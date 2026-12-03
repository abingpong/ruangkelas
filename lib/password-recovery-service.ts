import {digest,equalHash,hashPassword,randomToken} from "./passwords.ts";
import roster from "../data/class-roster.json" with {type:"json"};
import {RECOVERY_ADMIN_NRP,canIssuePasswordReset,type RecoveryUser} from "./password-recovery.ts";

const recoveryStudent=(nrp:string)=>roster.students.some(student=>student.nrp===nrp)&&nrp!==RECOVERY_ADMIN_NRP;

type RecoveryContext={
  user:RecoveryUser|null;db:D1Database|undefined;trusted:boolean;publicOrigins:string;
  allowMutation:(key:string,max:number,windowMs:number)=>Promise<boolean>;
};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const invalidLink=()=>json({error:"Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru kepada pengurus."},400);

function resetOrigin(request:Request,publicOrigins:string){
  const origins=publicOrigins.split(",").map(value=>value.trim()).filter(value=>{
    try{const url=new URL(value);return url.protocol==="https:"&&url.origin===value;}catch{return false;}
  });
  const incoming=request.headers.get("origin");
  if(incoming&&origins.includes(incoming))return incoming;
  if(origins.length)return origins[0];
  const local=new URL(request.url);
  if(local.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(local.hostname))return local.origin;
  return null;
}

export async function recoveryResponse(request:Request,{user,db,trusted,publicOrigins,allowMutation}:RecoveryContext):Promise<Response>{
  if(request.method!=="POST")return json({error:"Metode tidak didukung."},405);
  if(!trusted)return json({error:"Permintaan tidak diizinkan."},403);
  if(!db)return json({error:"Database belum tersedia."},503);
  try{
    // Bound streaming bodies before parsing so anonymous recovery cannot allocate an unbounded body.
    const reader=request.body?.getReader();let raw="";
    if(reader){
      const decoder=new TextDecoder();let size=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({error:"Isian terlalu panjang."},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}
      finally{reader.releaseLock();}
    }
    let body;try{body=JSON.parse(raw);}catch{return json({error:"Isian tidak valid."},400);}
    if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Isian tidak valid."},400);
    if(body.action==="issue"){
      if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
      if(!canIssuePasswordReset(user))return json({error:"Hanya akun NRP pengurus pemulihan yang dapat membuat tautan reset."},403);
      if(body.verified!==true)return json({error:"Verifikasi pemilik akun terlebih dahulu."},400);
      const nrp=typeof body.nrp==="string"?body.nrp.trim():"";
      if(!/^[0-9]{5,20}$/.test(nrp)||nrp===user.nrp)return json({error:"Pilih akun mahasiswa lain yang akan dipulihkan."},400);
      const origin=resetOrigin(request,publicOrigins);
      if(!origin)return json({error:"Alamat situs pemulihan belum dikonfigurasi."},503);
      if(!await allowMutation("recovery-issue:"+user.userId,20,15*60*1000))return json({error:"Terlalu banyak pembuatan tautan reset. Coba lagi dalam 15 menit."},429);
      const member=recoveryStudent(nrp)?await db.prepare("SELECT id,password_hash FROM members WHERE nrp=? AND password_hash IS NOT NULL").bind(nrp).first<{id:string;password_hash:string}>():null;
      if(!member)return json({error:"Akun mahasiswa tidak ditemukan."},404);
      const token=randomToken(),expiresAt=Date.now()+10*60*1000;
      await db.prepare(`INSERT INTO password_resets(token_hash,user_id,password_hash,expires_at) VALUES (?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,password_hash=excluded.password_hash,expires_at=excluded.expires_at`)
        .bind(await digest(token),member.id,member.password_hash,expiresAt).run();
      // The fragment never travels to the server in navigation requests or referrers.
      return json({resetUrl:origin+"/reset-password#token="+token,expiresAt});
    }
    if(body.action!=="redeem")return json({error:"Aksi tidak dikenali."},400);
    const token=typeof body.token==="string"?body.token:"";
    if(!/^[a-f0-9]{64}$/.test(token))return invalidLink();
    const tokenHash=await digest(token),ipHash=await digest(request.headers.get("cf-connecting-ip")||"local");
    if(!await allowMutation("recovery-ip:"+ipHash,30,15*60*1000)||!await allowMutation("recovery-token:"+tokenHash,8,15*60*1000))return json({error:"Terlalu banyak percobaan reset. Coba lagi dalam 15 menit."},429);
    const member=await db.prepare(`SELECT m.id,m.nrp,m.password_hash FROM password_resets r JOIN members m ON m.id=r.user_id
      WHERE r.token_hash=? AND r.expires_at>? AND m.password_hash=r.password_hash`).bind(tokenHash,Date.now()).first<{id:string;nrp:string;password_hash:string}>();
    if(!member||!recoveryStudent(member.nrp))return invalidLink();
    const password=typeof body.password==="string"?body.password:"";
    if(password.length<8||password.length>128||password===member.nrp)return json({error:"Gunakan password baru 8–128 karakter, berbeda dari NRP."},400);
    if(body.confirm!==password)return json({error:"Konfirmasi password baru belum sama."},400);
    if(equalHash(await hashPassword(password,member.password_hash),member.password_hash))return json({error:"Password baru harus berbeda dari password sebelumnya."},400);
    const nextHash=await hashPassword(password);
    // D1 batches are transactions: recheck token and password version inside the write to prevent replay/races.
    const results=await db.batch([
      db.prepare(`UPDATE members SET password_hash=?,must_change_password=0 WHERE id=? AND password_hash=?
        AND EXISTS (SELECT 1 FROM password_resets WHERE token_hash=? AND user_id=? AND password_hash=? AND expires_at>?)`)
        .bind(nextHash,member.id,member.password_hash,tokenHash,member.id,member.password_hash,Date.now()),
      db.prepare("DELETE FROM auth_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM members WHERE id=? AND password_hash=?)").bind(member.id,member.id,nextHash),
      db.prepare("DELETE FROM password_resets WHERE user_id=? AND EXISTS (SELECT 1 FROM members WHERE id=? AND password_hash=?)").bind(member.id,member.id,nextHash),
    ]);
    if(results[0].meta.changes!==1)return invalidLink();
    return json({ok:true});
  }catch(error){
    console.error("Password recovery failed",error instanceof Error?error.name:"unknown");
    return json({error:"Pemulihan password belum dapat diproses. Coba lagi sebentar."},503);
  }
}
