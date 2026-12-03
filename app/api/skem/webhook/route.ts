import {env} from "cloudflare:workers";
import {isClassStudent} from "../../../../lib/class-roster";
import {processSkemWebhook,verifySkemWebhookAuth} from "../../../../lib/skem-integration";

export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const driveId=(v:unknown)=>typeof v==="string"&&/^[A-Za-z0-9_-]{10,200}$/.test(v);

export async function POST(request:Request){
  if(!env.DB)return json({error:"Database belum tersedia."},503);
  if(!await verifySkemWebhookAuth(request,env))return json({error:"Unauthorized"},401);
  if(Number(request.headers.get("content-length"))>16384)return json({error:"Payload terlalu besar."},413);
  const raw=await request.text();
  if(raw.length>16384)return json({error:"Payload terlalu besar."},413);
  let payload:Record<string,unknown>;
  try{payload=JSON.parse(raw) as Record<string,unknown>;}catch{return json({error:"JSON tidak valid."},400);}
  if(!payload||typeof payload!=="object"||Array.isArray(payload))return json({error:"JSON tidak valid."},400);
  const nrp=typeof payload.nrp==="string"&&isClassStudent(payload.nrp)?payload.nrp.trim():null;
  const fileId=driveId(payload.fileId)?String(payload.fileId):undefined;
  const verifiedFolderId=driveId(payload.verifiedFolderId)?String(payload.verifiedFolderId):null;
  const fileName=typeof payload.fileName==="string"?payload.fileName.replace(/[\r\n]/g," ").trim().slice(0,200):undefined;
  const reason=typeof payload.reason==="string"?payload.reason.trim().slice(0,2000):null;
  const result=await processSkemWebhook(env,env.DB,{
    event:typeof payload.event==="string"?payload.event:undefined,
    operationId:typeof payload.operationId==="string"?payload.operationId.slice(0,100):null,
    fileId,fileName,nrp,verifiedFolderId,
    status:typeof payload.status==="string"?payload.status.slice(0,40):undefined,
    reason,
    approvedAt:typeof payload.approvedAt==="string"?payload.approvedAt.slice(0,64):null,
  });
  return json(result);
}
