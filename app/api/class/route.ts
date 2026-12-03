import {validTaskSubmission} from "../../../lib/task-submission";
import {moduleStorage} from "../../../lib/module-storage";
﻿import {taskHasExpired} from "../../../lib/task-deadlines";
import { getClassUser, sameOrigin } from "../../../lib/class-auth";
import { env } from "cloudflare:workers";
import { ensureInitialSchedule } from "../../../lib/initial-schedule";
import { ensureRosterNames } from "../../../lib/class-roster";
import roster from "../../../data/class-roster.json";
import {ensureLecturerTitles,lecturerDirectory,lecturerDisplayName,officialLecturer} from "../../../lib/lecturer-directory";
export const dynamic="force-dynamic";
const kinds=["courses","tasks","modules","schedule","lecturers","announcements"];
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
type StoredRecord={id:string;semester_id:string;kind:string;payload:string};
export async function GET(){return handle();}
export async function POST(request:Request){return handle(request);}
async function handle(request?:Request){
  try{
    const user=await getClassUser();
    if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
    const db=env.DB;if(!db)return json({error:"Database belum tersedia."},503);
    const me=await db.prepare("SELECT id,name,nrp,class_name,role,must_change_password FROM members WHERE id=?").bind(user.userId).first<{id:string;name:string;nrp:string;class_name:string;role:string;must_change_password:number}>();
    if(!me)return json({error:"Akun tidak ditemukan."},401);
    if(me.must_change_password)return json({error:"Ganti password sementara terlebih dahulu.",redirectTo:"/change-password"},403);
    const admin=me.role==="admin";
    await ensureInitialSchedule(db);await ensureRosterNames(db);await ensureLecturerTitles(db);
    async function record(id:string){
      return db!.prepare("SELECT id,semester_id,kind,payload FROM records WHERE id=?").bind(id).first<StoredRecord>();
    }
    async function canManage(courseId:string,semesterId:string){
      if(admin)return true;
      if(!courseId)return false;
      const course=await record(courseId);
      return Boolean(course&&course.kind==="courses"&&course.semester_id===semesterId&&JSON.parse(course.payload).pjNrp===me!.nrp);
    }
    async function canEdit(existing:StoredRecord){
      return admin||(["tasks","modules"].includes(existing.kind)&&await canManage(JSON.parse(existing.payload).courseId,existing.semester_id));
    }
    if(request){
      if(!sameOrigin(request))return json({error:"Permintaan tidak diizinkan."},403);
      const raw=await request.text();if(raw.length>30000)return json({error:"Data terlalu besar."},413);
      let b;try{b=JSON.parse(raw);}catch{return json({error:"Isian tidak valid."},400);}
      if(b.action==="profile"){
        if(!String(b.name||"").trim())return json({error:"Nama wajib diisi."},400);
        if(b.nrp!==undefined&&String(b.nrp)!==me.nrp)return json({error:"NRP akun tidak dapat diubah."},400);
        await db.prepare("UPDATE members SET name=?,class_name=? WHERE id=?").bind(String(b.name).trim().slice(0,100),String(b.className||"").slice(0,80),me.id).run();
      }else if(b.action==="complete"){
        const task=await record(String(b.taskId));
        if(!task||task.kind!=="tasks")return json({error:"Tugas tidak ditemukan."},404);
        if(taskHasExpired(JSON.parse(task.payload)))return json({error:"Deadline tugas sudah berakhir. Tugas tidak lagi ditampilkan pada daftar aktif."},409);
        const id=me.id+":"+task.id;
        if(b.done)await db.prepare("INSERT OR IGNORE INTO completions(id,user_id,task_id) VALUES (?,?,?)").bind(id,me.id,task.id).run();
        else await db.prepare("DELETE FROM completions WHERE id=?").bind(id).run();
      }else if(b.action==="save"){
        if(!kinds.includes(b.kind))return json({error:"Jenis data tidak valid."},400);
        if(!await db.prepare("SELECT id FROM semesters WHERE id=?").bind(b.semesterId).first())return json({error:"Pilih semester yang valid."},400);
        const p=b.payload;
        if(!p||typeof p!=="object"||!String(p.title||"").trim()||JSON.stringify(p).length>20000)return json({error:"Judul wajib diisi dan isi maksimal 20.000 karakter."},400);
        const addingTask=b.kind==="tasks"&&!b.id;
        if(!admin&&!addingTask&&(!["tasks","modules"].includes(b.kind)||!await canManage(String(p.courseId||""),b.semesterId)))return json({error:"Hanya pengurus atau PJ mata kuliah ini yang dapat mengelola tugas dan modulnya."},403);
        if(!admin&&addingTask&&!p.courseId)return json({error:"Pilih mata kuliah untuk tugas ini."},400);
        if(b.id){
          const old=await record(String(b.id));
          if(!old)return json({error:"Data tidak ditemukan."},404);
          if(old.kind!==b.kind||old.semester_id!==b.semesterId)return json({error:"Jenis data atau semester tidak sesuai."},400);
          if(!await canEdit(old))return json({error:"Data ini bukan mata kuliah yang kamu tangani."},403);
        }
        if(b.kind==="tasks"&&!validTaskSubmission(p))return json({error:"Cara pengumpulan atau bentuk tugas tidak valid."},400);
        if(b.kind==="tasks"&&typeof p.url==="string")p.url=p.url.trim();
        if(p.url){try{if(!["http:","https:"].includes(new URL(p.url).protocol))throw 0;}catch{return json({error:"Gunakan tautan http:// atau https:// yang valid."},400);}}
        if(["tasks","modules","schedule"].includes(b.kind)&&p.courseId){
          const course=await record(String(p.courseId));
          if(!course||course.kind!=="courses"||course.semester_id!==b.semesterId)return json({error:"Mata kuliah harus berasal dari semester yang dipilih."},400);
        }
        if(b.kind==="modules"){
          const previous=b.id?await record(String(b.id)):null;
          const old=previous?JSON.parse(previous.payload):{};
          if(p.fileId&&p.fileId!==old.fileId)return json({error:"File modul tidak dapat dipindahkan melalui formulir ini."},403);
          for(const key of ["fileId","fileName","fileType","fileSize"]){if(old[key]!==undefined)p[key]=old[key];else delete p[key];}
          if(!p.fileId&&!p.url)return json({error:"Unggah file atau isi tautan materi."},400);
        }
        if(b.kind==="lecturers"){
          const entered=String(p.title).trim();p.title=lecturerDisplayName(entered);
          if(p.title!==entered){p.nameSourceUrl=lecturerDirectory.sourceUrl;p.nameCheckedAt=lecturerDirectory.checkedAt;}
        }
        if(b.kind==="courses"){
          const nrp=String(p.pjNrp||"").trim();
          if(nrp&&!roster.students.some(student=>student.nrp===nrp)&&!await db.prepare("SELECT id FROM members WHERE nrp=? AND password_hash IS NOT NULL").bind(nrp).first())return json({error:"Pilih PJ dari daftar mahasiswa kelas."},400);
          p.pjNrp=nrp;
        }
        if(b.kind==="schedule"&&(!["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"].includes(p.day)||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(p.start)||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(p.end)||p.end<=p.start))return json({error:"Hari atau jam jadwal tidak valid."},400);
        if(b.kind==="tasks"&&p.due&&!Number.isFinite(Date.parse(p.due)))return json({error:"Deadline tidak valid."},400);
        await db.prepare("INSERT INTO records(id,semester_id,kind,payload) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload WHERE records.semester_id=excluded.semester_id AND records.kind=excluded.kind").bind(b.id||crypto.randomUUID(),b.semesterId,b.kind,JSON.stringify(p)).run();
      }else if(b.action==="delete"){
        const old=await record(String(b.id));if(!old)return json({error:"Data tidak ditemukan."},404);
        if(!await canEdit(old))return json({error:"Kamu tidak berhak menghapus data mata kuliah ini."},403);
        const file=old.kind==="modules"?await db.prepare("SELECT object_key FROM module_files WHERE module_id=?").bind(old.id).first<{object_key:string}>():null;
        await db.batch([db.prepare("DELETE FROM completions WHERE task_id=?").bind(old.id),db.prepare("DELETE FROM module_files WHERE module_id=?").bind(old.id),db.prepare("DELETE FROM records WHERE id=?").bind(old.id)]);
        if(file)try{await moduleStorage()?.delete(file.object_key);}catch(e){console.error("Deleted module cleanup",e);}
      }else if(b.action==="semester"){
        if(!admin)return json({error:"Hanya pengurus yang dapat mengelola semester."},403);
        const name=String(b.name||"").trim();if(!name)return json({error:"Nama semester wajib diisi."},400);
        const sid=crypto.randomUUID();
        await db.prepare("INSERT INTO semesters(id,name,active) VALUES (?,?,0)").bind(sid,name.slice(0,100)).run();
        if(b.copyFrom){
          const old=await db.prepare("SELECT id,kind,payload FROM records WHERE semester_id=? AND kind IN ('courses','lecturers','schedule')").bind(b.copyFrom).all<{id:string;kind:string;payload:string}>();
          const ids=new Map(old.results.map(r=>[r.id,crypto.randomUUID()]));
          if(old.results.length)await db.batch(old.results.map(r=>{
            const p=JSON.parse(r.payload);if(p.courseId)p.courseId=ids.get(p.courseId)||"";if(p.lecturerId)p.lecturerId=ids.get(p.lecturerId)||"";
            if(r.kind==="courses"){p.pjNrp="";delete p.pjName;}
            return db!.prepare("INSERT INTO records(id,semester_id,kind,payload) VALUES (?,?,?,?)").bind(ids.get(r.id),sid,r.kind,JSON.stringify(p));
          }));
        }
      }else if(b.action==="activate"){
        if(!admin)return json({error:"Hanya pengurus yang dapat mengaktifkan semester."},403);
        if(!await db.prepare("SELECT id FROM semesters WHERE id=?").bind(b.id).first())return json({error:"Semester tidak ditemukan."},404);
        await db.batch([db.prepare("UPDATE semesters SET active=0"),db.prepare("UPDATE semesters SET active=1 WHERE id=?").bind(b.id)]);
      }else return json({error:"Aksi tidak dikenali."},400);
    }
    const [profile,ss,rs,cs,members]=await Promise.all([
      db.prepare("SELECT id,name,nrp,class_name,role FROM members WHERE id=?").bind(me.id).first(),
      db.prepare("SELECT * FROM semesters ORDER BY rowid DESC").all(),
      db.prepare("SELECT * FROM records ORDER BY rowid DESC").all<StoredRecord>(),
      db.prepare("SELECT task_id FROM completions WHERE user_id=?").bind(me.id).all<{task_id:string}>(),
      db.prepare("SELECT id,name,nrp,role FROM members WHERE password_hash IS NOT NULL").all<{id:string;name:string;nrp:string;role:string}>(),
    ]);
    const candidates=new Map(roster.students.map(s=>[s.nrp,{nrp:s.nrp,name:s.name}]));
    for(const member of members.results)if(!candidates.has(member.nrp))candidates.set(member.nrp,{nrp:member.nrp,name:member.name});
    const records=rs.results.map(r=>{
      const p=JSON.parse(r.payload);
      return {...p,id:r.id,kind:r.kind,semester_id:r.semester_id,...(r.kind==="courses"?{pjName:candidates.get(p.pjNrp)?.name||""}:{}),...(r.kind==="lecturers"?{photoUrl:officialLecturer(p.title||"")?.photo||""}:{})};
    });
    return json({me:profile,semesters:ss.results,records,completed:cs.results.map(c=>c.task_id),members:admin?members.results:[],students:Array.from(candidates.values()),lecturerDirectory});
  }catch(e){console.error("Class API",e);return json({error:"Data gagal diproses. Coba lagi sebentar."},500);}
}
