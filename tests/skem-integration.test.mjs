import test from "node:test";
import assert from "node:assert/strict";
import {readdir,readFile} from "node:fs/promises";
import {sqliteD1} from "./helpers/sqlite-d1.mjs";
import {uploadPdfToSkemDrive,syncStudentSkemStatus,processSkemWebhook,syncAllVerifiedMoves,verifySkemWebhookAuth,notifySkemUpload} from "../lib/skem-integration.ts";
import {TelegramError} from "../lib/telegram-api.ts";

async function setupDb(){
  const db=sqliteD1();
  const dir=new URL("../drizzle/",import.meta.url);
  const files=(await readdir(dir)).filter(f=>f.endsWith(".sql")).sort();
  for(const f of files)db.exec(await readFile(new URL(f,dir),"utf8"));
  await db.prepare("INSERT INTO members(id,email,name,nrp,class_name,role,username,password_hash,must_change_password) VALUES (?,?,?,?,?,?,?,?,0)")
    .bind("u1","nabil@test","Muhammad Nabil Syah Putra","3225600080","D4 Teknik Komputer C","student","3225600080","hash").run();
  await db.prepare("INSERT INTO telegram_targets(id,user_id,chat_id,kind,title,active,created_at) VALUES ('private:u1','u1','123456','private','Chat pribadi',1,1000)").run();
  return db;
}

function baseEnv(db){
  return {
    DB:db,
    SKEM_PORTAL_URL:"https://skemtkc.vercel.app",
    SKEM_INTEGRATION_SECRET:"integration-secret-32-chars-minimum",
    TELEGRAM_BOT_TOKEN:"123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11",
    TELEGRAM_BOT_USERNAME:"TeknikKomputerC_Bot",
    TELEGRAM_WEBHOOK_SECRET:"webhook-secret-token",
  };
}

test("webhook auth validates bearer secret",async()=>{
  const env=baseEnv(null);
  assert.equal(await verifySkemWebhookAuth(new Request("https://tekkomc.web.id/api/skem/webhook"),env),false);
  assert.equal(await verifySkemWebhookAuth(new Request("https://tekkomc.web.id/api/skem/webhook",{headers:{Authorization:"Bearer wrong"}}),env),false);
  assert.equal(await verifySkemWebhookAuth(new Request("https://tekkomc.web.id/api/skem/webhook",{headers:{Authorization:"Bearer "+env.SKEM_INTEGRATION_SECRET}}),env),true);
});

test("uploadPdfToSkemDrive validates PDF, chunks >2MiB uploads, and records skem_files",async()=>{
  const db=await setupDb();
  const env=baseEnv(db);
  const calls=[];
  const pdf=new Uint8Array(3*1024*1024);
  pdf.set(new TextEncoder().encode("%PDF-1.7\n"),0);
  pdf.set(new TextEncoder().encode("\n%%EOF"),pdf.length-6);

  const uploaded=await uploadPdfToSkemDrive(env,db,{nrp:"3225600080",fileName:"SKEM - Test.pdf",bytes:pdf},{
    fetch:async(url,init)=>{
      calls.push({url:String(url),method:init.method,headers:Object.fromEntries(new Headers(init.headers).entries())});
      if(String(url).endsWith("/start"))return Response.json({uploadUrl:"https://www.googleapis.com/upload/drive/v3/files?u=1",uploadToken:"tok",exp:Date.now()+60000,studentFolderId:"folder80",studentFolderName:"Muhammad Nabil Syah Putra",fileName:"SKEM - Test.pdf"});
      const offset=Number(new Headers(init.headers).get("X-Upload-Offset"));
      if(offset===0)return Response.json({done:false});
      return Response.json({done:true,file:{id:"driveFile1",name:"SKEM - Test.pdf",size:String(pdf.length),modifiedTime:"2026-11-25T10:00:00Z",md5Checksum:"abc",studentFolderId:"folder80",studentFolderName:"Muhammad Nabil Syah Putra",driveUrl:"https://drive.google.com/file/d/driveFile1/view"}});
    },
  });

  assert.equal(uploaded.id,"driveFile1");
  assert.equal(calls.length,3);
  const row=await db.prepare("SELECT * FROM skem_files WHERE file_id='driveFile1'").first();
  assert.equal(row.location_state,"student");
  assert.equal(row.decision_status,"pending");
});

test("syncStudentSkemStatus detects move from student folder to Telah Diverifikasi and sends Telegram once",async()=>{
  const db=await setupDb();
  const env=baseEnv(db);
  await db.prepare("INSERT INTO skem_files(file_id,nrp,file_name,location_state,decision_status,updated_at) VALUES ('f1','3225600080','SKEM - Seminar.pdf','student','pending',1000)").run();
  const telegramSent=[];
  const deps={
    fetch:async()=>Response.json({
      nrp:"3225600080",studentFolderId:"folder80",studentFolderName:"Muhammad Nabil Syah Putra",
      verifiedFolderId:"vf80",driveUrl:"https://drive.google.com/drive/folders/folder80",verifiedDriveUrl:"https://drive.google.com/drive/folders/vf80",
      files:[{id:"f1",name:"SKEM - Seminar.pdf",size:"1234",modifiedTime:"2026-11-25T11:00:00Z",md5Checksum:"x",location:"verified",status:"verified",reason:null,approvedAt:"2026-11-25T11:00:00Z",decidedAt:2000,operationId:"op1",driveUrl:"https://drive.google.com/file/d/f1/view"}],
    }),
    sendTelegram:async(_tok,method,body)=>{telegramSent.push({method,body});return {};},
  };

  await syncStudentSkemStatus(env,db,"3225600080",deps);
  await syncStudentSkemStatus(env,db,"3225600080",deps); // Idempotent second call.

  assert.equal(telegramSent.length,1);
  assert.equal(telegramSent[0].body.chat_id,"123456");
  assert.match(telegramSent[0].body.text,/Telah Diverifikasi/);
  const notes=await db.prepare("SELECT * FROM skem_notifications WHERE user_id='u1'").all();
  assert.equal(notes.results.length,1);
  assert.equal(notes.results[0].event_type,"verified");
  assert.ok(notes.results[0].telegram_sent_at>0);
});

test("processSkemWebhook handles verified & rejected events and deactivates blocked Telegram target",async()=>{
  const db=await setupDb();
  const env=baseEnv(db);
  const sent=[];
  await processSkemWebhook(env,db,{event:"skem.verified",operationId:"op1",fileId:"f2",fileName:"SKEM - Lomba.pdf",nrp:"3225600080",verifiedFolderId:"vf80",approvedAt:"2026-11-25T12:00:00Z"},{
    sendTelegram:async(_t,_m,b)=>{sent.push(b);return {};},
  });
  await processSkemWebhook(env,db,{event:"skem.verified",operationId:"op1",fileId:"f2",fileName:"SKEM - Lomba.pdf",nrp:"3225600080",verifiedFolderId:"vf80",approvedAt:"2026-11-25T12:00:00Z"},{
    sendTelegram:async(_t,_m,b)=>{sent.push(b);return {};},
  });
  assert.equal(sent.length,1);

  // Blocked bot returns 403 -> marks telegram_targets inactive without throwing.
  await processSkemWebhook(env,db,{event:"skem.rejected",operationId:"op2",fileId:"f3",fileName:"SKEM - Salah.pdf",nrp:"3225600080",reason:"Lampiran buram"},{
    sendTelegram:async()=>{throw new TelegramError(403);},
  });
  const target=await db.prepare("SELECT active FROM telegram_targets WHERE id='private:u1'").first();
  assert.equal(target.active,0);
});

test("syncAllVerifiedMoves avoids spamming historical files on baseline and notifies on subsequent move",async()=>{
  const db=await setupDb();
  const env=baseEnv(db);
  const sent=[];
  let phase=1;
  const deps={
    fetch:async()=>{
      if(phase===1)return Response.json({verifiedFiles:[{fileId:"old1",fileName:"Old.pdf",nrp:"3225600080",studentFolderId:"folder80",verifiedFolderId:"vf80",approvedAt:"2026-11-01T10:00:00Z",modifiedTime:"2026-11-01T10:00:00Z"}],decisions:[]});
      return Response.json({verifiedFiles:[
        {fileId:"old1",fileName:"Old.pdf",nrp:"3225600080",studentFolderId:"folder80",verifiedFolderId:"vf80",approvedAt:"2026-11-01T10:00:00Z",modifiedTime:"2026-11-01T10:00:00Z"},
        {fileId:"new1",fileName:"New.pdf",nrp:"3225600080",studentFolderId:"folder80",verifiedFolderId:"vf80",approvedAt:"2026-11-25T13:00:00Z",modifiedTime:"2026-11-25T13:00:00Z"},
      ],decisions:[]});
    },
    sendTelegram:async(_t,_m,b)=>{sent.push(b);return {};},
  };

  // Phase 1: initial baseline silently records old1 without spamming.
  const r1=await syncAllVerifiedMoves(env,1_000_000,deps);
  assert.equal(r1.scanned,true);
  assert.equal(r1.notified,0);
  assert.equal(sent.length,0);

  // Within 10 minutes: throttled.
  const throttled=await syncAllVerifiedMoves(env,1_000_000+5*60*1000,deps);
  assert.equal(throttled.scanned,false);

  // Phase 2 after 16 minutes: new1 triggers Telegram notification via decision scan (even with drive=0)!
  phase=2;
  const r2=await syncAllVerifiedMoves(env,1_000_000+16*60*1000,{
    fetch:async(url)=>{
      if(String(url).includes("drive=0"))return Response.json({verifiedFiles:[],decisions:[{operationId:"op-new",fileId:"new1",fileName:"New.pdf",nrp:"3225600080",verifiedFolderId:"vf80",status:"approved",reason:null,approvedAt:"2026-11-25T13:00:00Z",createdAt:2000}]});
      return deps.fetch();
    },
    sendTelegram:deps.sendTelegram,
  });
  assert.equal(r2.scanned,true);
  assert.equal(r2.notified,1);
  assert.equal(sent.length,1);
  assert.match(sent[0].text,/New\.pdf/);
});

test("portalFetch rejects HTTP redirects to prevent bearer token leakage",async()=>{
  const db=await setupDb();
  const env=baseEnv(db);
  await assert.rejects(()=>syncStudentSkemStatus(env,db,"3225600080",{
    fetch:async()=>new Response(null,{status:302,headers:{Location:"https://evil.example/"}}),
  }),/tidak valid/);
});

test("notifySkemUpload sends new-upload alert to the configured admin's private Telegram chat only",async()=>{
  const db=await setupDb();
  await db.prepare("INSERT INTO members(id,email,name,nrp,class_name,role,username,password_hash,must_change_password) VALUES (?,?,?,?,?,?,?,?,0)")
    .bind("u2","budi@test","Budi","3225600099","D4 Teknik Komputer C","student","3225600099","hash").run();
  await db.prepare("INSERT INTO telegram_targets(id,user_id,chat_id,kind,title,active,created_at) VALUES ('private:u2','u2','999999','private','Chat pribadi',1,1000)").run();
  const env=baseEnv(db);
  const sent=[];
  const count=await notifySkemUpload(env,db,{nrp:"3225600099",studentName:"Budi\nX",fileName:"SKEM - Seminar.pdf",driveUrl:"https://drive.google.com/file/d/abc/view",uploadedAt:Date.UTC(2026,10,30,3,0)},{
    sendTelegram:async(_t,method,body)=>{sent.push({method,body});return {};},
  });
  assert.equal(count,1);
  assert.equal(sent.length,1);
  assert.equal(sent[0].body.chat_id,"123456"); // Nabil, not the uploader.
  assert.match(sent[0].body.text,/SKEM baru/);
  assert.match(sent[0].body.text,/Budi X/);
  assert.match(sent[0].body.text,/3225600099/);
  assert.match(sent[0].body.text,/SKEM - Seminar\.pdf/);
  assert.equal(sent[0].body.reply_markup.inline_keyboard[0][0].url,"https://drive.google.com/file/d/abc/view");

  // Override recipients via env; non-Drive URLs never become buttons.
  const sent2=[];
  await notifySkemUpload({...env,SKEM_UPLOAD_NOTIFY_NRP:"3225600099"},db,{nrp:"3225600080",studentName:null,fileName:"a.pdf",driveUrl:"https://evil.example/x"},{
    sendTelegram:async(_t,_m,body)=>{sent2.push(body);return {};},
  });
  assert.equal(sent2.length,1);
  assert.equal(sent2[0].chat_id,"999999");
  assert.equal(sent2[0].reply_markup,undefined);

  // Blocked bot deactivates the target without throwing; no bot config sends nothing.
  assert.equal(await notifySkemUpload(env,db,{nrp:"3225600099",studentName:"Budi",fileName:"b.pdf",driveUrl:null},{sendTelegram:async()=>{throw new TelegramError(403);}}),0);
  assert.equal((await db.prepare("SELECT active FROM telegram_targets WHERE id='private:u1'").first()).active,0);
  assert.equal(await notifySkemUpload({...env,TELEGRAM_BOT_TOKEN:undefined},db,{nrp:"1",studentName:null,fileName:"c.pdf",driveUrl:null}),0);
});
