import {moduleStorage,StorageError} from "../../../lib/module-storage";
import {env} from "cloudflare:workers";
import {getClassUser,sameOrigin,rateLimit} from "../../../lib/class-auth";
import {MAX_MODULE_SIZE,moduleMime,validSignature} from "../../../lib/module-files";
export const dynamic="force-dynamic";
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
type Row={id:string;kind:string;semester_id:string;payload:string};
export async function POST(request:Request){
  let storage:ReturnType<typeof moduleStorage>=null;
  let uploadedKey="";
  let reservationId="";
  let committed=false;
  try{
    const user=await getClassUser();
    if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
    if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu.",redirectTo:"/change-password"},403);
    if(!sameOrigin(request))return json({error:"Permintaan tidak diizinkan."},403);
    const db=env.DB;
    if(!db)return json({error:"Database belum tersedia."},503);
    if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return json({error:"Format unggahan tidak valid."},400);
    const limit=MAX_MODULE_SIZE+64*1024;
    if(Number(request.headers.get("content-length"))>limit)return json({error:"Ukuran file maksimal 25 MB."},413);
    let received=0,tooLarge=false;
    let form:FormData;
    try{
      const body=request.body?.pipeThrough(new TransformStream({transform(chunk,controller){received+=chunk.byteLength;if(received>limit){tooLarge=true;throw Error("limit");}controller.enqueue(chunk);}}));
      form=await new Response(body,{headers:{"Content-Type":request.headers.get("content-type")!}}).formData();
    }catch{return json({error:tooLarge?"Ukuran file maksimal 25 MB.":"Unggahan tidak dapat dibaca."},tooLarge?413:400);}
    const text=(name:string)=>String(form.get(name)||"").trim();
    const id=text("id")||crypto.randomUUID(),semesterId=text("semesterId"),courseId=text("courseId");
    const title=text("title"),description=text("description"),url=text("url");
    if(!title||title.length>150||description.length>10000)return json({error:"Judul wajib diisi (maksimal 150 karakter). Keterangan maksimal 10.000 karakter."},400);
    if(url){try{if(!["http:","https:"].includes(new URL(url).protocol))throw 0;}catch{return json({error:"Tautan harus berupa http:// atau https://."},400);}}
    const semester=await db.prepare("SELECT id,name FROM semesters WHERE id=?").bind(semesterId).first<{id:string;name:string}>();
    if(!semester)return json({error:"Pilih semester yang valid."},400);
    const record=(key:string)=>db.prepare("SELECT id,kind,semester_id,payload FROM records WHERE id=?").bind(key).first<Row>();
    const old=await record(id);
    if(form.get("id")&&!old)return json({error:"Modul tidak ditemukan."},404);
    if(old&&(old.kind!=="modules"||old.semester_id!==semesterId))return json({error:"Modul atau semester tidak sesuai."},400);
    const destination=courseId?await record(courseId):null;
    if(!destination||destination.kind!=="courses"||destination.semester_id!==semesterId)return json({error:"Pilih mata kuliah dari semester yang sama."},400);
    const oldPayload=old?JSON.parse(old.payload):{};
    if(user.role!=="admin"){
      if(!destination||JSON.parse(destination.payload).pjNrp!==user.nrp)return json({error:"Hanya PJ mata kuliah ini yang dapat mengunggah modul."},403);
      if(old){const original=await record(oldPayload.courseId||"");if(!original||original.semester_id!==semesterId||JSON.parse(original.payload).pjNrp!==user.nrp)return json({error:"Modul asal bukan mata kuliah yang kamu tangani."},403);}
    }
    const value=form.get("file");
    const file=value instanceof File&&value.size?value:null;
    if(!file&&!oldPayload.fileId&&!url)return json({error:"Unggah file atau isi tautan materi."},400);
    const payload:Record<string,unknown>={title,description,courseId,url};
    const context={semesterId,semesterName:semester.name,courseId,courseName:JSON.parse(destination.payload).title as string,fileName:""};
    const statements=[];
    let previousKey="";
    if(file){
      storage=moduleStorage();
      if(!storage)return json({error:"Penyimpanan file belum terhubung. Jalankan ulang server setelah konfigurasi diperbarui."},503);
      if(file.size>MAX_MODULE_SIZE)return json({error:"Ukuran file maksimal 25 MB."},413);
      const name=file.name.replace(/[\u0000-\u001f\u007f/\\]/g,"_").slice(0,180);
      const mime=moduleMime(name);
      if(!mime)return json({error:"Jenis file belum didukung. Gunakan PDF, gambar, dokumen Office, teks, atau ZIP."},400);
      if(!validSignature(new Uint8Array(await file.slice(0,16).arrayBuffer()),mime))return json({error:"Isi file tidak sesuai ekstensi. Pilih berkas asli yang valid."},400);
      if(!await rateLimit(db,"module-upload:"+user.userId,40,60*60*1000))return json({error:"Terlalu banyak unggahan. Coba lagi nanti."},429);
      const fileId=crypto.randomUUID();
      await db.prepare("DELETE FROM storage_reservations WHERE expires_at<=?").bind(Date.now()).run();
      const reserved=await db.prepare("INSERT INTO storage_reservations(id,size,expires_at) SELECT ?,?,? WHERE (SELECT COALESCE(SUM(size),0) FROM module_files)+(SELECT COALESCE(SUM(size),0) FROM storage_reservations)+?<=?").bind(fileId,file.size,Date.now()+15*60*1000,file.size,storage.limitBytes).run();
      if(reserved.meta.changes!==1)return json({error:"Penyimpanan kelas mendekati batas paket gratis. Hapus modul lama atau gunakan tautan materi."},413);
      reservationId=fileId;
      uploadedKey=`modules/${semesterId}/${fileId}`;
      const uploaded=await storage.put(uploadedKey,file,mime,{...context,fileName:name});
      uploadedKey=uploaded.objectKey;
      if(uploaded.storagePath)payload.storagePath=uploaded.storagePath;
      if(oldPayload.fileId){const previous=await db.prepare("SELECT object_key FROM module_files WHERE id=? AND module_id=?").bind(oldPayload.fileId,id).first<{object_key:string}>();previousKey=previous?.object_key||"";}
      Object.assign(payload,{fileId,fileName:name,fileType:mime,fileSize:file.size});
      statements.push(db.prepare("DELETE FROM storage_reservations WHERE id=?").bind(reservationId));
      statements.push(db.prepare("DELETE FROM module_files WHERE module_id=?").bind(id));
      statements.push(db.prepare("INSERT INTO module_files(id,module_id,object_key,name,mime,size,uploader_id,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(fileId,id,uploadedKey,name,mime,file.size,user.userId,Date.now()));
    }else {
      for(const key of ["fileId","fileName","fileType","fileSize","storagePath"])if(oldPayload[key]!==undefined)payload[key]=oldPayload[key];
      if(oldPayload.fileId&&oldPayload.courseId!==courseId){
        const current=await db.prepare("SELECT object_key FROM module_files WHERE id=? AND module_id=?").bind(oldPayload.fileId,id).first<{object_key:string}>();
        storage=moduleStorage();
        if(current?.object_key.startsWith("drive:")){
          if(!storage)throw new StorageError("Koneksi Google Drive belum tersedia.");
          payload.storagePath=await storage.move(current.object_key,{...context,fileName:oldPayload.fileName});
        }
      }
    }
    await db.batch([db.prepare("INSERT INTO records(id,semester_id,kind,payload) VALUES (?,?,'modules',?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload").bind(id,semesterId,JSON.stringify(payload)),...statements]);
    committed=true;
    if(previousKey)try{await storage?.delete(previousKey);}catch(e){console.error("Old module file cleanup",e);}
    return json({ok:true,id});
  }catch(e){
    if(uploadedKey&&!committed)try{await storage?.delete(uploadedKey);}catch{}
    if(reservationId)try{await env.DB?.prepare("DELETE FROM storage_reservations WHERE id=?").bind(reservationId).run();}catch{}
    console.error("Module upload",e);
    return json({error:e instanceof StorageError?e.message:"Modul gagal disimpan. Coba lagi sebentar."},e instanceof StorageError?e.status:500);
  }
}
