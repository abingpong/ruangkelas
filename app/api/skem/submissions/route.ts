import {env} from "cloudflare:workers";
import {getClassUser} from "../../../../lib/class-auth";
import {isClassStudent} from "../../../../lib/class-roster";
import {skemIntegrationReady,syncStudentSkemStatus} from "../../../../lib/skem-integration";

export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(){
  const user=await getClassUser();
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
  if(!isClassStudent(user.nrp))return json({configured:false,files:[]});
  if(!env.DB)return json({error:"Database belum tersedia."},503);
  if(!skemIntegrationReady(env))return json({configured:false,files:[]});
  try{
    const result=await syncStudentSkemStatus(env,env.DB,user.nrp);
    return json({configured:true,...result});
  }catch(error){
    return json({configured:true,error:error instanceof Error?error.message:"Status pengajuan SKEM belum dapat dimuat."},502);
  }
}
