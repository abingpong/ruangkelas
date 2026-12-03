import { env } from "cloudflare:workers";
import { createSession,digest,equalHash,getClassUser,guestCookie,hashPassword,rateLimit,sameOrigin,SESSION_COOKIE,sessionCookie } from "../../../lib/class-auth";
import { GUEST_AGE } from "../../../lib/auth-sessions";
import { isClassStudent } from "../../../lib/class-roster";
import { cookies } from "next/headers";
export const dynamic = "force-dynamic";
const json=(body:unknown,status=200,headers:HeadersInit={})=>{const h=new Headers(headers);h.set("Cache-Control","no-store");return Response.json(body,{status,headers:h});};

export async function GET() {
  return json({authenticated:Boolean(await getClassUser())});
}

export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) return json({error:"Permintaan tidak diizinkan."},403);
    const db=env.DB;if(!db)return json({error:"Database belum tersedia."},503);
    const raw=await request.text();if(raw.length>2000)return json({error:"Isian terlalu panjang."},413);
    let b;
    try { b=JSON.parse(raw); } catch { return json({error:"Isian tidak valid."},400); }
    if(b.action==="logout"){
      const token=(await cookies()).get(SESSION_COOKIE)?.value;
      if(token)await db.prepare("DELETE FROM auth_sessions WHERE token_hash=?").bind(await digest(token)).run();
      return json({ok:true},200,[["Set-Cookie",sessionCookie("",request,0)],["Set-Cookie",guestCookie(request,0)]]);
    }
    if(b.action==="guest"){
      if(await getClassUser())return json({ok:true,redirectTo:"/"});
      return json({ok:true,redirectTo:"/"},200,{"Set-Cookie":guestCookie(request,GUEST_AGE)});
    }
    if(b.action==="change-password"||b.action==="update-password"){
      const current=await getClassUser();if(!current)return json({error:"Silakan masuk terlebih dahulu."},401);
      const temporary=b.action==="change-password";
      if(temporary&&!current.mustChangePassword)return json({error:"Password sementara sudah diganti. Gunakan Profil saya untuk mengubah password."},400);
      if(!temporary&&current.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu.",redirectTo:"/change-password"},403);
      const next=typeof b.password==="string"?b.password:"";
      const previous=typeof b.currentPassword==="string"?b.currentPassword:"";
      if(next.length<8||next.length>128||next===current.nrp)return json({error:"Gunakan password baru 8-128 karakter, berbeda dari NRP."},400);
      if(!temporary&&(!previous||previous.length>128))return json({error:"Masukkan password saat ini."},400);
      if(!temporary&&b.confirm!==next)return json({error:"Konfirmasi password baru belum sama."},400);
      if(!await rateLimit(db,"password-change:"+current.userId,8,15*60*1000))return json({error:"Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit."},429);
      const member=await db.prepare("SELECT password_hash FROM members WHERE id=?").bind(current.userId).first<{password_hash:string}>();
      if(!member?.password_hash)return json({error:"Akun tidak ditemukan."},401);
      if(!temporary&&!equalHash(await hashPassword(previous,member.password_hash),member.password_hash))return json({error:"Password saat ini salah."},400);
      if(equalHash(await hashPassword(next,member.password_hash),member.password_hash))return json({error:"Password baru harus berbeda dari password saat ini."},400);
      const passwordHash=await hashPassword(next);
      const result=await db.batch([
        db.prepare("UPDATE members SET password_hash=?,must_change_password=0 WHERE id=? AND password_hash=?").bind(passwordHash,current.userId,member.password_hash),
        db.prepare("DELETE FROM auth_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM members WHERE id=? AND password_hash=?)").bind(current.userId,current.userId,passwordHash),
        db.prepare("DELETE FROM password_resets WHERE user_id=? AND EXISTS (SELECT 1 FROM members WHERE id=? AND password_hash=?)").bind(current.userId,current.userId,passwordHash),
      ]);
      if(result[0].meta.changes!==1)return json({error:"Password sudah berubah dari sesi lain. Silakan masuk kembali."},409);
      const session=await createSession(db,current.userId,request,passwordHash);
      if(!session)return json({error:"Password sudah berubah dari sesi lain. Silakan masuk kembali.",redirectTo:"/login"},409,{"Set-Cookie":sessionCookie("",request,0)});
      return json({ok:true,...(temporary?{redirectTo:"/"}:{})},200,{"Set-Cookie":session});
    }
    if(b.action==="register")return json({error:"Pendaftaran mandiri ditutup. Akun hanya disediakan untuk mahasiswa kelas."},403);
    if(b.action!=="login")return json({error:"Aksi tidak dikenali."},400);
    const nrp=String(b.nrp||"").trim();
    const password=typeof b.password==="string"?b.password:"";
    if(!/^[0-9]{5,20}$/.test(nrp))return json({error:"Masukkan NRP yang benar, berupa 5-20 angka."},400);
    if(!password||password.length>128)return json({error:"Masukkan password, maksimal 128 karakter."},400);
    const ip=request.headers.get("cf-connecting-ip")||"local";
    if(!await rateLimit(db,"auth-ip:"+await digest(ip),40,15*60*1000)||!await rateLimit(db,"auth-nrp:"+nrp,10,15*60*1000))return json({error:"Terlalu banyak percobaan. Coba lagi dalam 15 menit."},429);

    if(b.action==="login"){
      const member=await db.prepare("SELECT id,password_hash,must_change_password FROM members WHERE nrp=? AND password_hash IS NOT NULL").bind(nrp).first<{id:string;password_hash:string;must_change_password:number}>();
      const dummy="pbkdf2-sha256:100000:00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000";
      const calculated=await hashPassword(password,member?.password_hash||dummy);
      if(!member||!isClassStudent(nrp)||!equalHash(calculated,member.password_hash))return json({error:"NRP atau password salah."},401);
      await db.prepare("DELETE FROM auth_limits WHERE key=?").bind("auth-nrp:"+nrp).run();
      const session=await createSession(db,member.id,request,member.password_hash);
      if(!session)return json({error:"NRP atau password salah."},401);
      return json({ok:true,redirectTo:member.must_change_password?"/change-password":"/"},200,[["Set-Cookie",session],["Set-Cookie",guestCookie(request,0)]]);
    }

  }catch(e){
    console.error("Auth request failed",e instanceof Error?e.name:"unknown");
    if(e instanceof Error&&/unique/i.test(e.message))return json({error:"NRP sudah terdaftar. Silakan login."},409);
    return json({error:"Permintaan gagal. Coba lagi sebentar."},500);
  }
}
