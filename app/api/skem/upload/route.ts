import {env} from "cloudflare:workers";
import {getClassUser,rateLimit,sameOrigin} from "../../../../lib/class-auth";
import {isClassStudent} from "../../../../lib/class-roster";
import {notifySkemUpload,skemIntegrationReady,uploadPdfToSkemDrive} from "../../../../lib/skem-integration";

export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const MAX_PDF_BYTES=20*1024*1024;

export async function POST(request:Request){
  try{
    const user=await getClassUser();
    if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
    if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
    if(!isClassStudent(user.nrp))return json({error:"Akun ini tidak terdaftar pada daftar mahasiswa SKEM kelas."},403);
    if(!sameOrigin(request))return json({error:"Permintaan tidak diizinkan."},403);
    if(!env.DB)return json({error:"Database belum tersedia."},503);
    if(!skemIntegrationReady(env))return json({error:"Integrasi otomatis Google Drive SKEM belum diaktifkan oleh pengelola."},503);
    if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return json({error:"Format unggahan tidak valid."},400);
    const limit=MAX_PDF_BYTES+64*1024;
    if(Number(request.headers.get("content-length"))>limit)return json({error:"Ukuran PDF SKEM maksimal 20 MB."},413);
    let received=0,tooLarge=false,form:FormData;
    try{
      const body=request.body?.pipeThrough(new TransformStream({transform(chunk,controller){received+=chunk.byteLength;if(received>limit){tooLarge=true;throw Error("limit");}controller.enqueue(chunk);}}));
      form=await new Response(body,{headers:{"Content-Type":request.headers.get("content-type")!}}).formData();
    }catch{return json({error:tooLarge?"Ukuran PDF SKEM maksimal 20 MB.":"Unggahan tidak dapat dibaca."},tooLarge?413:400);}
    const value=form.get("file");
    const file=value instanceof File&&value.size?value:null;
    if(!file)return json({error:"File PDF SKEM tidak ditemukan."},400);
    if(file.size>MAX_PDF_BYTES)return json({error:"Ukuran PDF SKEM maksimal 20 MB."},413);
    if(!await rateLimit(env.DB,"skem-upload:"+user.userId,20,60*60*1000))return json({error:"Terlalu banyak unggahan SKEM. Coba lagi nanti."},429);
    const bytes=new Uint8Array(await file.arrayBuffer());
    const uploaded=await uploadPdfToSkemDrive(env,env.DB,{nrp:user.nrp,fileName:file.name||`SKEM - ${user.nrp}.pdf`,bytes});
    // Unggahan sudah sukses; kegagalan Telegram tidak boleh menggagalkan respons.
    await notifySkemUpload(env,env.DB,{nrp:user.nrp,studentName:user.displayName,fileName:uploaded.name,driveUrl:uploaded.driveUrl}).catch(()=>console.error("SKEM upload Telegram notify failed"));
    return json({ok:true,file:uploaded});
  }catch(error){
    return json({error:error instanceof Error?error.message:"PDF SKEM gagal dikirim ke Drive."},502);
  }
}
