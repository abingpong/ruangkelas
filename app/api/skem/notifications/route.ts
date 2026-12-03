import {env} from "cloudflare:workers";
import {getClassUser,sameOrigin} from "../../../../lib/class-auth";

export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(){
  const user=await getClassUser();
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
  if(!env.DB)return json({error:"Database belum tersedia."},503);
  const rows=await env.DB.prepare("SELECT id,file_id AS fileId,file_name AS fileName,event_type AS eventType,message,reason,read_at AS readAt,created_at AS createdAt FROM skem_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20").bind(user.userId).all<{id:string;fileId:string;fileName:string;eventType:string;message:string;reason:string|null;readAt:number|null;createdAt:number}>();
  const unread=rows.results.filter(row=>!row.readAt).length;
  return json({notifications:rows.results,unread});
}

export async function POST(request:Request){
  const user=await getClassUser();
  if(!user)return json({error:"Silakan masuk terlebih dahulu."},401);
  if(user.mustChangePassword||!sameOrigin(request))return json({error:"Permintaan tidak diizinkan."},403);
  if(!env.DB)return json({error:"Database belum tersedia."},503);
  if(Number(request.headers.get("content-length"))>1024)return json({error:"Data terlalu besar."},413);
  const raw=await request.text();
  if(raw.length>1024)return json({error:"Data terlalu besar."},413);
  let body:Record<string,unknown>={};
  try{body=JSON.parse(raw) as Record<string,unknown>;}catch{return json({error:"Data tidak valid."},400);}
  if(!body||typeof body!=="object"||Array.isArray(body)||body.action!=="read")return json({error:"Aksi tidak valid."},400);
  const now=Date.now();
  if(typeof body.id==="string"&&body.id&&body.id.length<=100){
    await env.DB.prepare("UPDATE skem_notifications SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL").bind(now,body.id,user.userId).run();
  }else{
    await env.DB.prepare("UPDATE skem_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL").bind(now,user.userId).run();
  }
  return json({ok:true});
}
