import {env} from "cloudflare:workers";
import {getClassUser} from "../../../../lib/class-auth";

export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});

// Contact number and upload folder stay in server secrets so they never ship in public JS or the repository.
export async function GET(){
  const user=await getClassUser();
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
  const whatsapp=/^\d{8,15}$/.test(env.SKEM_WHATSAPP_NUMBER||"")?env.SKEM_WHATSAPP_NUMBER!:"";
  let driveUploadUrl="";
  try{const url=new URL(env.SKEM_DRIVE_UPLOAD_URL||"");if(url.protocol==="https:"&&url.hostname==="drive.google.com")driveUploadUrl=url.href;}catch{}
  return json({whatsapp,driveUploadUrl});
}
