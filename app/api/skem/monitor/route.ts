import {getClassUser} from "../../../../lib/class-auth";
import {monitorQuery,parseMonitorResponse,parseMonitorCredits,SKEM_MONITOR_ENDPOINT} from "../../../../lib/skem-monitor";
export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
  const user=await getClassUser();
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
  const page=Number(new URL(request.url).searchParams.get("page")||1);
  if(!Number.isSafeInteger(page)||page<1||page>1000)return json({error:"Halaman tidak valid."},400);
  try{
    const response=await fetch(SKEM_MONITOR_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(monitorQuery(user.nrp,(page-1)*100+1)),signal:AbortSignal.timeout(20000),cache:"no-store"});
    if(!response.ok)throw Error("Laporan SKEM sedang tidak tersedia.");
    const text=await response.text();
    let credits:number|null=null;
    try{credits=parseMonitorCredits(text);}catch{/* History remains available if the upstream summary fails. */}
    return json({...parseMonitorResponse(text),credits,nrp:user.nrp,page});
  }catch{return json({error:"Monitoring SKEM belum dapat dimuat dari PENS. Coba lagi atau buka laporan resmi."},502);}
}
