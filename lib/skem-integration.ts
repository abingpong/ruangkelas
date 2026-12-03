import {digest,equalHash} from "./passwords.ts";
import {TelegramError,telegramReady,telegramRequest} from "./telegram-api.ts";

export type SkemRemoteFile={
  id:string;name:string;size:string|null;modifiedTime:string|null;md5Checksum:string|null;
  location:"student"|"verified";
  status:"verified"|"approved"|"rejected"|"processing"|"needs-review"|"pending";
  reason:string|null;approvedAt:string|null;decidedAt:number|null;operationId:string|null;driveUrl:string;
};
export type SkemNotification={
  id:string;fileId:string;fileName:string;eventType:string;message:string;reason:string|null;readAt:number|null;createdAt:number;
};
export type SkemEnv=Cloudflare.Env & {SKEM_PORTAL_URL?:string;SKEM_INTEGRATION_SECRET?:string;SKEM_UPLOAD_NOTIFY_NRP?:string};
export type SkemDeps={fetch?:typeof fetch;sendTelegram?:typeof telegramRequest};

const CHUNK_BYTES=2*1024*1024; // 2 MiB: multiple of 256 KiB and well below Vercel's 4.5 MB limit.
const MAX_PDF_BYTES=20*1024*1024;
const SCAN_INTERVAL_MS=15*60*1000;
const DRIVE_SCAN_INTERVAL_MS=60*60*1000;

export function skemPortalOrigin(env:SkemEnv):string|null{
  const raw=env.SKEM_PORTAL_URL?.trim();
  if(!raw)return null;
  try{
    const url=new URL(raw);
    if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(url.hostname)))return null;
    return url.origin;
  }catch{return null;}
}

export function skemIntegrationReady(env:SkemEnv){
  return Boolean(skemPortalOrigin(env)&&env.SKEM_INTEGRATION_SECRET&&env.SKEM_INTEGRATION_SECRET.trim().length>=16);
}

export async function verifySkemWebhookAuth(request:Request,env:SkemEnv):Promise<boolean>{
  const secret=env.SKEM_INTEGRATION_SECRET?.trim();
  if(!secret||secret.length<16)return false;
  const auth=request.headers.get("Authorization")||"";
  const match=auth.match(/^Bearer\s+(.+)$/i);
  if(!match)return false;
  const [given,expected]=await Promise.all([digest(match[1].trim()),digest(secret)]);
  return equalHash(given,expected);
}

function formatWib(iso:string|null|undefined){
  const date=iso?new Date(iso):new Date();
  if(!Number.isFinite(date.getTime()))return new Date().toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})+" WIB";
  return date.toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"})+" WIB";
}

function telegramMessageFor(eventType:"verified"|"rejected",fileName:string,reason:string|null,approvedAt:string|null){
  const safeName=fileName.replace(/[\r\n]/g," ").slice(0,140);
  if(eventType==="verified"){
    return `🎉 SKEM kamu telah diverifikasi!\n\n📄 Berkas: ${safeName}\n📁 Folder: Telah Diverifikasi\n🗓 Disetujui: ${formatWib(approvedAt)}\n\nCek status dan tautan berkas di menu Verifikasi SKEM pada TKC 25 Sinau.`;
  }
  const note=reason?reason.replace(/[\r\n]+/g," ").slice(0,300):"Silakan periksa kembali formulir dan lampiran.";
  return `⚠️ Pengajuan SKEM perlu diperbaiki\n\n📄 Berkas: ${safeName}\n💬 Catatan Dosen Wali: ${note}\n\nPerbaiki formulir lalu kirim ulang melalui SKEM Template di TKC 25 Sinau.`;
}

async function deliverSkemTelegram(env:SkemEnv,db:D1Database,notificationId:string,userId:string,text:string,deps:SkemDeps={}){
  if(!telegramReady(env))return false;
  const target=await db.prepare("SELECT id,chat_id FROM telegram_targets WHERE user_id=? AND active=1 AND kind='private'").bind(userId).first<{id:string;chat_id:string}>();
  if(!target)return false;
  const claimed=await db.prepare("UPDATE skem_notifications SET telegram_sent_at=-1 WHERE id=? AND telegram_sent_at IS NULL").bind(notificationId).run();
  if(claimed.meta.changes!==1)return false;
  const send=deps.sendTelegram??telegramRequest;
  try{
    await send(env.TELEGRAM_BOT_TOKEN!,"sendMessage",{
      chat_id:target.chat_id,
      text,
      link_preview_options:{is_disabled:true},
      reply_markup:{inline_keyboard:[[{text:"Buka Verifikasi SKEM",url:"https://tekkomc.web.id/skem-verification"}]]},
    });
    await db.prepare("UPDATE skem_notifications SET telegram_sent_at=? WHERE id=? AND telegram_sent_at=-1").bind(Date.now(),notificationId).run();
    return true;
  }catch(error){
    const failure=error instanceof TelegramError?error:null;
    if(failure?.code===403)await db.prepare("UPDATE telegram_targets SET active=0 WHERE id=?").bind(target.id).run();
    if(failure?.migrateTo)await db.prepare("UPDATE telegram_targets SET chat_id=? WHERE id=?").bind(failure.migrateTo,target.id).run();
    await db.prepare("UPDATE skem_notifications SET telegram_sent_at=NULL WHERE id=? AND telegram_sent_at=-1").bind(notificationId).run();
    return false;
  }
}

/** NRP pengelola yang menerima pemberitahuan setiap ada unggahan SKEM baru (bisa diganti lewat SKEM_UPLOAD_NOTIFY_NRP, pisahkan dengan koma). */
export const DEFAULT_SKEM_UPLOAD_NOTIFY_NRP="3225600080";

export function skemUploadNotifyNrps(env:SkemEnv):string[]{
  const raw=env.SKEM_UPLOAD_NOTIFY_NRP?.trim()||DEFAULT_SKEM_UPLOAD_NOTIFY_NRP;
  return [...new Set(raw.split(",").map(v=>v.trim()).filter(v=>/^\d{4,32}$/.test(v)))];
}

/** Kirim pemberitahuan unggahan SKEM baru ke chat Telegram pribadi pengelola. Tidak pernah melempar error. */
export async function notifySkemUpload(env:SkemEnv,db:D1Database,input:{
  nrp:string;studentName:string|null;fileName:string;driveUrl:string|null;uploadedAt?:number;
},deps:SkemDeps={}){
  if(!telegramReady(env))return 0;
  const nrps=skemUploadNotifyNrps(env);
  if(!nrps.length)return 0;
  const targets=await db.prepare(`SELECT t.id,t.chat_id FROM telegram_targets t JOIN members m ON m.id=t.user_id
    WHERE t.active=1 AND t.kind='private' AND m.password_hash IS NOT NULL AND m.must_change_password=0 AND m.nrp IN (${nrps.map(()=>"?").join(",")})`)
    .bind(...nrps).all<{id:string;chat_id:string}>().catch(()=>null);
  if(!targets?.results.length)return 0;
  const clean=(v:string,max:number)=>v.replace(/[\r\n]+/g," ").trim().slice(0,max);
  const when=new Date(input.uploadedAt??Date.now()).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"})+" WIB";
  const text=`📥 Ada SKEM baru diunggah!\n\n👤 Mahasiswa: ${input.studentName?clean(input.studentName,100):"-"}\n🆔 NRP: ${clean(input.nrp,32)}\n📄 Berkas: ${clean(input.fileName,140)}\n🗓 Diunggah: ${when}\n\nBerkas sudah masuk ke folder mahasiswa di Drive dan menunggu review Dosen Wali.`;
  const driveUrl=input.driveUrl&&/^https:\/\/drive\.google\.com\//.test(input.driveUrl)?input.driveUrl:null;
  const send=deps.sendTelegram??telegramRequest;
  let sent=0;
  for(const target of targets.results){
    try{
      await send(env.TELEGRAM_BOT_TOKEN!,"sendMessage",{
        chat_id:target.chat_id,
        text,
        link_preview_options:{is_disabled:true},
        ...(driveUrl?{reply_markup:{inline_keyboard:[[{text:"Buka berkas di Drive",url:driveUrl}]]}}:{}),
      });
      sent++;
    }catch(error){
      const failure=error instanceof TelegramError?error:null;
      if(failure?.code===403)await db.prepare("UPDATE telegram_targets SET active=0 WHERE id=?").bind(target.id).run().catch(()=>{});
      if(failure?.migrateTo)await db.prepare("UPDATE telegram_targets SET chat_id=? WHERE id=?").bind(failure.migrateTo,target.id).run().catch(()=>{});
    }
  }
  return sent;
}

async function createAndSendNotification(env:SkemEnv,db:D1Database,input:{
  nrp:string;fileId:string;fileName:string;eventType:"verified"|"rejected";eventKey:string;reason:string|null;approvedAt:string|null;now:number;
},deps:SkemDeps={}){
  const member=await db.prepare("SELECT id FROM members WHERE nrp=? AND password_hash IS NOT NULL AND must_change_password=0").bind(input.nrp).first<{id:string}>();
  if(!member)return false;
  const message=input.eventType==="verified"
    ?`File "${input.fileName}" telah dipindahkan dari folder mahasiswa ke folder Telah Diverifikasi.`
    :`File "${input.fileName}" ditolak Dosen Wali${input.reason?`: ${input.reason}`:"."}`;
  const id=crypto.randomUUID();
  const inserted=await db.prepare(`INSERT INTO skem_notifications(id,user_id,file_id,file_name,event_type,event_key,message,reason,created_at)
    VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,file_id,event_type,event_key) DO NOTHING RETURNING id`)
    .bind(id,member.id,input.fileId,input.fileName,input.eventType,input.eventKey,message,input.reason,input.now).first<{id:string}>();
  if(!inserted)return false;
  await deliverSkemTelegram(env,db,inserted.id,member.id,telegramMessageFor(input.eventType,input.fileName,input.reason,input.approvedAt),deps);
  return true;
}

async function portalFetch(env:SkemEnv,path:string,init:RequestInit={},deps:SkemDeps={}){
  const origin=skemPortalOrigin(env);
  if(!origin||!env.SKEM_INTEGRATION_SECRET)throw Error("Integrasi skemtkc belum dikonfigurasi.");
  const headers=new Headers(init.headers);
  headers.set("Authorization",`Bearer ${env.SKEM_INTEGRATION_SECRET.trim()}`);
  const response=await (deps.fetch??fetch)(origin+path,{...init,headers,redirect:"manual",signal:AbortSignal.timeout(25000)});
  if(response.status>=300&&response.status<400){
    await response.body?.cancel();
    throw Error("Respons skemtkc tidak valid.");
  }
  if(!response.ok){
    const err=await response.json().catch(()=>null) as {error?:string}|null;
    throw Error(err?.error||"Layanan skemtkc belum merespons.");
  }
  return response.json();
}

export async function uploadPdfToSkemDrive(env:SkemEnv,db:D1Database,input:{nrp:string;fileName:string;bytes:Uint8Array},deps:SkemDeps={}){
  if(input.bytes.length<1||input.bytes.length>MAX_PDF_BYTES)throw Error("Ukuran PDF maksimal 20 MB.");
  const head=new TextDecoder().decode(input.bytes.subarray(0,5));
  const tail=new TextDecoder().decode(input.bytes.subarray(Math.max(0,input.bytes.length-1024)));
  if(head!=="%PDF-"||!tail.includes("%%EOF"))throw Error("File bukan PDF yang valid.");
  const start=await portalFetch(env,"/api/integration/submissions/start",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({nrp:input.nrp,fileName:input.fileName,size:input.bytes.length}),
  },deps) as {uploadUrl:string;uploadToken:string;exp:number;studentFolderId:string;studentFolderName:string;fileName:string};

  let uploaded:SkemRemoteFile&{studentFolderId:string;studentFolderName:string}|null=null;
  for(let offset=0;offset<input.bytes.length;offset+=CHUNK_BYTES){
    const slice=input.bytes.subarray(offset,Math.min(input.bytes.length,offset+CHUNK_BYTES));
    const res=await portalFetch(env,"/api/integration/submissions/chunk",{
      method:"PUT",
      headers:{
        "Content-Type":"application/pdf",
        "X-Upload-Url":start.uploadUrl,
        "X-Upload-Token":start.uploadToken,
        "X-Upload-Exp":String(start.exp),
        "X-Student-Folder-Id":start.studentFolderId,
        "X-Student-Nrp":input.nrp,
        "X-Upload-Offset":String(offset),
        "X-Upload-Total":String(input.bytes.length),
      },
      body:new Uint8Array(slice),
    },deps) as {done:boolean;file?:SkemRemoteFile&{studentFolderId:string;studentFolderName:string}};
    if(res.done&&res.file)uploaded=res.file;
  }
  if(!uploaded)throw Error("Unggahan PDF ke Drive belum selesai.");
  const now=Date.now();
  await db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,drive_url,updated_at)
    VALUES (?,?,?,'student','pending',?,?)
    ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state='student',decision_status='pending',drive_url=excluded.drive_url,updated_at=excluded.updated_at`)
    .bind(uploaded.id,input.nrp,uploaded.name,uploaded.driveUrl,now).run();
  return uploaded;
}

type StoredSkemFile={
  file_id:string;nrp:string;file_name:string;location_state:string;decision_status:string;
  reason:string|null;verified_folder_id:string|null;approved_at:string|null;
  notified_verified_at:number|null;notified_rejected_at:number|null;
};

export async function syncStudentSkemStatus(env:SkemEnv,db:D1Database,nrp:string,deps:SkemDeps={}){
  const data=await portalFetch(env,`/api/integration/submissions?nrp=${encodeURIComponent(nrp)}`,{method:"GET"},deps) as {
    nrp:string;studentFolderId:string;studentFolderName:string;verifiedFolderId:string|null;driveUrl:string;verifiedDriveUrl:string|null;files:SkemRemoteFile[];
  };
  const now=Date.now();
  const [existingRows,baseline]=await Promise.all([
    db.prepare("SELECT file_id,nrp,file_name,location_state,decision_status,reason,verified_folder_id,approved_at,notified_verified_at,notified_rejected_at FROM skem_files WHERE nrp=?").bind(nrp).all<StoredSkemFile>(),
    db.prepare("SELECT value FROM skem_sync_state WHERE key='baseline-v1'").first<{value:string}>(),
  ]);
  const existing=new Map(existingRows.results.map(r=>[r.file_id,r]));
  const upserts:D1PreparedStatement[]=[];
  for(const file of data.files){
    const prev=existing.get(file.id);
    const locationState=file.location==="verified"||file.status==="verified"?"verified":"student";
    let notifiedVerifiedAt=prev?.notified_verified_at??null;
    let notifiedRejectedAt=prev?.notified_rejected_at??null;
    const movedToVerified=locationState==="verified"&&((prev&&prev.location_state==="student")||(Boolean(baseline)&&!notifiedVerifiedAt));
    if(movedToVerified&&!notifiedVerifiedAt){
      notifiedVerifiedAt=now;
      await createAndSendNotification(env,db,{
        nrp,fileId:file.id,fileName:file.name,eventType:"verified",
        eventKey:`verified:${data.verifiedFolderId||"drive"}`,reason:null,approvedAt:file.approvedAt,now,
      },deps);
    }else if(locationState==="verified"&&!baseline&&!prev){
      notifiedVerifiedAt=now;
    }
    if(file.status==="rejected"&&!notifiedRejectedAt&&(prev?.decision_status==="pending"||prev?.decision_status==="processing"||Boolean(baseline))){
      notifiedRejectedAt=now;
      await createAndSendNotification(env,db,{
        nrp,fileId:file.id,fileName:file.name,eventType:"rejected",
        eventKey:`rejected:${file.operationId||file.decidedAt||"1"}`,reason:file.reason,approvedAt:null,now,
      },deps);
    }else if(file.status==="rejected"&&!baseline&&!prev){
      notifiedRejectedAt=now;
    }
    const unchanged=Boolean(
      prev&&
      prev.file_name===file.name&&
      prev.location_state===locationState&&
      prev.decision_status===file.status&&
      (prev.reason??null)===(file.reason??null)&&
      (prev.verified_folder_id??null)===(data.verifiedFolderId??prev.verified_folder_id??null)&&
      (prev.approved_at??null)===(file.approvedAt??prev.approved_at??null)&&
      prev.notified_verified_at===notifiedVerifiedAt&&
      prev.notified_rejected_at===notifiedRejectedAt
    );
    if(unchanged)continue;
    upserts.push(db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,reason,verified_folder_id,approved_at,drive_url,updated_at,notified_verified_at,notified_rejected_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state=excluded.location_state,decision_status=excluded.decision_status,reason=excluded.reason,verified_folder_id=COALESCE(excluded.verified_folder_id,skem_files.verified_folder_id),approved_at=COALESCE(excluded.approved_at,skem_files.approved_at),drive_url=excluded.drive_url,updated_at=excluded.updated_at,notified_verified_at=COALESCE(skem_files.notified_verified_at,excluded.notified_verified_at),notified_rejected_at=COALESCE(skem_files.notified_rejected_at,excluded.notified_rejected_at)`)
      .bind(file.id,nrp,file.name,locationState,file.status,file.reason,data.verifiedFolderId,file.approvedAt,file.driveUrl,now,notifiedVerifiedAt,notifiedRejectedAt));
  }
  if(upserts.length)await db.batch(upserts);
  return data;
}

export async function processSkemWebhook(env:SkemEnv,db:D1Database,payload:{
  event?:string;operationId?:string|null;fileId?:string;fileName?:string;nrp?:string|null;verifiedFolderId?:string|null;status?:string;reason?:string|null;approvedAt?:string|null;
},deps:SkemDeps={}){
  if(!payload.fileId||!payload.fileName||!payload.nrp)return {ok:false,ignored:true};
  const now=Date.now();
  const driveUrl=`https://drive.google.com/file/d/${payload.fileId}/view`;
  if(payload.event==="skem.verified"){
    await db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,verified_folder_id,approved_at,drive_url,updated_at,notified_verified_at)
      VALUES (?,?,?,'verified','verified',?,?,?,?,?)
      ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state='verified',decision_status='verified',reason=NULL,verified_folder_id=COALESCE(excluded.verified_folder_id,skem_files.verified_folder_id),approved_at=COALESCE(excluded.approved_at,skem_files.approved_at),updated_at=excluded.updated_at,notified_verified_at=COALESCE(skem_files.notified_verified_at,excluded.notified_verified_at)`)
      .bind(payload.fileId,payload.nrp,payload.fileName,payload.verifiedFolderId??null,payload.approvedAt??null,driveUrl,now,now).run();
    await createAndSendNotification(env,db,{
      nrp:payload.nrp,fileId:payload.fileId,fileName:payload.fileName,eventType:"verified",
      eventKey:`verified:${payload.verifiedFolderId||"drive"}`,reason:null,approvedAt:payload.approvedAt??null,now,
    },deps);
    return {ok:true};
  }
  if(payload.event==="skem.rejected"){
    await db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,reason,drive_url,updated_at,notified_rejected_at)
      VALUES (?,?,?,'student','rejected',?,?,?,?)
      ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state='student',decision_status='rejected',reason=excluded.reason,updated_at=excluded.updated_at,notified_rejected_at=COALESCE(skem_files.notified_rejected_at,excluded.notified_rejected_at)`)
      .bind(payload.fileId,payload.nrp,payload.fileName,payload.reason??null,driveUrl,now,now).run();
    await createAndSendNotification(env,db,{
      nrp:payload.nrp,fileId:payload.fileId,fileName:payload.fileName,eventType:"rejected",
      eventKey:`rejected:${payload.operationId||"1"}`,reason:payload.reason??null,approvedAt:null,now,
    },deps);
    return {ok:true};
  }
  return {ok:false,ignored:true};
}

export async function syncAllVerifiedMoves(env:SkemEnv,now=Date.now(),deps:SkemDeps={}){
  const db=env.DB;
  if(!db||!skemIntegrationReady(env))return {scanned:false,notified:0};
  const [last,lastDrive,baseline,existingRows]=await Promise.all([
    db.prepare("SELECT value FROM skem_sync_state WHERE key='last-verified-scan'").first<{value:string}>(),
    db.prepare("SELECT value FROM skem_sync_state WHERE key='last-drive-scan'").first<{value:string}>(),
    db.prepare("SELECT value FROM skem_sync_state WHERE key='baseline-v1'").first<{value:string}>(),
    db.prepare("SELECT file_id,nrp,file_name,location_state,decision_status,reason,verified_folder_id,approved_at,notified_verified_at,notified_rejected_at FROM skem_files").all<StoredSkemFile>(),
  ]);
  if(last&&now-Number(last.value)<SCAN_INTERVAL_MS)return {scanned:false,notified:0};
  const includeDrive=!baseline||!lastDrive||now-Number(lastDrive.value)>=DRIVE_SCAN_INTERVAL_MS;
  await db.prepare("INSERT INTO skem_sync_state(key,value,updated_at) VALUES ('last-verified-scan',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(String(now),now).run();
  if(includeDrive){
    await db.prepare("INSERT INTO skem_sync_state(key,value,updated_at) VALUES ('last-drive-scan',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(String(now),now).run();
  }

  const scan=await portalFetch(env,`/api/integration/verified-scan?drive=${includeDrive?1:0}`,{method:"GET"},deps) as {
    verifiedFiles:{fileId:string;fileName:string;nrp:string;studentFolderId:string;verifiedFolderId:string;approvedAt:string|null;modifiedTime:string|null}[];
    decisions:{operationId:string;fileId:string;fileName:string;nrp:string|null;verifiedFolderId:string|null;status:string;reason:string|null;approvedAt:string|null;createdAt:number}[];
  };
  const existing=new Map(existingRows.results.map(r=>[r.file_id,r]));
  const upserts:D1PreparedStatement[]=[];
  let notified=0;

  for(const vf of scan.verifiedFiles){
    const prev=existing.get(vf.fileId);
    const shouldNotify=(prev?.location_state==="student"||Boolean(baseline))&&!prev?.notified_verified_at;
    const notifiedAt=prev?.notified_verified_at||(shouldNotify||!baseline?now:null);
    const unchanged=Boolean(prev&&prev.file_name===vf.fileName&&prev.location_state==="verified"&&prev.decision_status==="verified"&&(prev.verified_folder_id??null)===vf.verifiedFolderId&&(prev.approved_at??null)===(vf.approvedAt??prev.approved_at??null)&&prev.notified_verified_at===notifiedAt);
    if(!unchanged){
      upserts.push(db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,verified_folder_id,approved_at,drive_url,updated_at,notified_verified_at)
        VALUES (?,?,?,'verified','verified',?,?,?,?,?)
        ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state='verified',decision_status='verified',reason=NULL,verified_folder_id=COALESCE(excluded.verified_folder_id,skem_files.verified_folder_id),approved_at=COALESCE(excluded.approved_at,skem_files.approved_at),updated_at=excluded.updated_at,notified_verified_at=COALESCE(skem_files.notified_verified_at,excluded.notified_verified_at)`)
        .bind(vf.fileId,vf.nrp,vf.fileName,vf.verifiedFolderId,vf.approvedAt,`https://drive.google.com/file/d/${vf.fileId}/view`,now,notifiedAt));
      existing.set(vf.fileId,{file_id:vf.fileId,nrp:vf.nrp,file_name:vf.fileName,location_state:"verified",decision_status:"verified",reason:null,verified_folder_id:vf.verifiedFolderId,approved_at:vf.approvedAt,notified_verified_at:notifiedAt,notified_rejected_at:prev?.notified_rejected_at??null});
    }
    if(shouldNotify){
      if(await createAndSendNotification(env,db,{nrp:vf.nrp,fileId:vf.fileId,fileName:vf.fileName,eventType:"verified",eventKey:`verified:${vf.verifiedFolderId}`,reason:null,approvedAt:vf.approvedAt,now},deps))notified++;
    }
  }
  for(const d of scan.decisions){
    if(!d.nrp)continue;
    if(d.status==="approved"&&d.verifiedFolderId){
      const prev=existing.get(d.fileId);
      const shouldNotify=(prev?.location_state==="student"||Boolean(baseline))&&!prev?.notified_verified_at;
      const notifiedAt=prev?.notified_verified_at||(shouldNotify||!baseline?now:null);
      const unchanged=Boolean(prev&&prev.file_name===d.fileName&&prev.location_state==="verified"&&prev.decision_status==="verified"&&(prev.verified_folder_id??null)===d.verifiedFolderId&&prev.notified_verified_at===notifiedAt);
      if(!unchanged){
        upserts.push(db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,verified_folder_id,approved_at,drive_url,updated_at,notified_verified_at)
          VALUES (?,?,?,'verified','verified',?,?,?,?,?)
          ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,location_state='verified',decision_status='verified',reason=NULL,verified_folder_id=COALESCE(excluded.verified_folder_id,skem_files.verified_folder_id),approved_at=COALESCE(excluded.approved_at,skem_files.approved_at),updated_at=excluded.updated_at,notified_verified_at=COALESCE(skem_files.notified_verified_at,excluded.notified_verified_at)`)
          .bind(d.fileId,d.nrp,d.fileName,d.verifiedFolderId,d.approvedAt,`https://drive.google.com/file/d/${d.fileId}/view`,now,notifiedAt));
        existing.set(d.fileId,{file_id:d.fileId,nrp:d.nrp,file_name:d.fileName,location_state:"verified",decision_status:"verified",reason:null,verified_folder_id:d.verifiedFolderId,approved_at:d.approvedAt,notified_verified_at:notifiedAt,notified_rejected_at:prev?.notified_rejected_at??null});
      }
      if(shouldNotify){
        if(await createAndSendNotification(env,db,{nrp:d.nrp,fileId:d.fileId,fileName:d.fileName,eventType:"verified",eventKey:`verified:${d.verifiedFolderId}`,reason:null,approvedAt:d.approvedAt,now},deps))notified++;
      }
      continue;
    }
    if(d.status!=="rejected")continue;
    const prev=existing.get(d.fileId);
    const shouldNotify=(prev?.decision_status==="pending"||prev?.decision_status==="processing"||Boolean(baseline))&&!prev?.notified_rejected_at;
    const notifiedAt=prev?.notified_rejected_at||(shouldNotify||!baseline?now:null);
    const unchanged=Boolean(prev&&prev.file_name===d.fileName&&prev.decision_status==="rejected"&&(prev.reason??null)===(d.reason??null)&&prev.notified_rejected_at===notifiedAt);
    if(!unchanged){
      upserts.push(db.prepare(`INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,reason,drive_url,updated_at,notified_rejected_at)
        VALUES (?,?,?,'student','rejected',?,?,?,?)
        ON CONFLICT(file_id) DO UPDATE SET file_name=excluded.file_name,decision_status='rejected',reason=excluded.reason,updated_at=excluded.updated_at,notified_rejected_at=COALESCE(skem_files.notified_rejected_at,excluded.notified_rejected_at)`)
        .bind(d.fileId,d.nrp,d.fileName,d.reason,`https://drive.google.com/file/d/${d.fileId}/view`,now,notifiedAt));
    }
    if(shouldNotify){
      if(await createAndSendNotification(env,db,{nrp:d.nrp,fileId:d.fileId,fileName:d.fileName,eventType:"rejected",eventKey:`rejected:${d.operationId}`,reason:d.reason,approvedAt:null,now},deps))notified++;
    }
  }
  for(let i=0;i<upserts.length;i+=50)await db.batch(upserts.slice(i,i+50));
  if(!baseline)await db.prepare("INSERT OR IGNORE INTO skem_sync_state(key,value,updated_at) VALUES ('baseline-v1','1',?)").bind(now).run();
  return {scanned:true,driveScanned:includeDrive,notified};
}
