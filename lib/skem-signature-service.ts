import {boundedBody,MAX_SIGNATURE_BYTES,validateSignaturePng} from "./skem-signature.ts";
type SignatureContext={user:{userId:string;mustChangePassword:number}|null;db:D1Database|undefined;trusted:boolean;allowMutation:()=>Promise<boolean>};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function signatureResponse(request:Request,{user,db,trusted,allowMutation}:SignatureContext):Promise<Response> {
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu.",redirectTo:"/change-password"},403);
  if(!db)return json({error:"Database belum tersedia."},503);
  try{
    if(request.method==="GET"){
      const row=await db.prepare("SELECT png_base64 FROM member_signatures WHERE user_id=?").bind(user.userId).first<{png_base64:string}>();
      return json({signature:row?"data:image/png;base64,"+row.png_base64:null});
    }
    if(!["PUT","DELETE"].includes(request.method))return json({error:"Metode tidak didukung."},405);
    if(!trusted)return json({error:"Permintaan tidak diizinkan."},403);
    if(!await allowMutation())return json({error:"Terlalu banyak perubahan tanda tangan. Coba lagi nanti."},429);
    if(request.method==="DELETE"){
      await db.prepare("DELETE FROM member_signatures WHERE user_id=?").bind(user.userId).run();return json({signature:null});
    }
    if(request.headers.get("Content-Type")?.split(";")[0]!=="image/png")return json({error:"Gunakan PNG transparan."},415);
    let bytes:Uint8Array;
    try{bytes=await boundedBody(request,MAX_SIGNATURE_BYTES);}catch{return json({error:"PNG tanda tangan maksimal 256 KB."},413);}
    try{await validateSignaturePng(bytes);}catch(error){return json({error:error instanceof Error?error.message:"PNG tidak valid."},400);}
    let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);const base64=btoa(binary);
    await db.prepare("INSERT INTO member_signatures(user_id,png_base64,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET png_base64=excluded.png_base64,updated_at=excluded.updated_at").bind(user.userId,base64,Date.now()).run();
    return json({signature:"data:image/png;base64,"+base64});
  }catch(error){console.error("Signature storage failure",error instanceof Error?error.name:"unknown");return json({error:"Tanda tangan belum dapat diproses. Coba lagi sebentar."},503);}
}
