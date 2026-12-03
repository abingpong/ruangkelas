import fs from "node:fs/promises";
import {writeFileSync} from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import ts from "typescript";
import {googleDriveStorage} from "../lib/google-drive-storage.ts";
import {moduleMime,validSignature} from "../lib/module-files.ts";
import {cleanModuleTitle} from "../lib/module-title.ts";
import {projectRoot} from "./sites-env.mjs";

// Owner-authorized bulk import. Private download references and resume state stay in work/.
const semesterArgument=process.argv.indexOf("--semester");
const semesterNumber=semesterArgument<0?2:Number(process.argv[semesterArgument+1]);
if(![1,2].includes(semesterNumber))throw Error("Semester must be 1 or 2.");
const modulePrefix=`s${semesterNumber}-drive-module-`;
const directory=path.join(projectRoot,`work/semester-${semesterNumber}-import`);
const read=async file=>JSON.parse((await fs.readFile(file,"utf8")).replace(/^\uFEFF/,""));
const save=async(file,value)=>fs.writeFile(file,JSON.stringify(value,null,2)+"\n",{mode:0o600});
const quote=value=>value===null?"NULL":typeof value==="number"?String(value):"'"+String(value).replaceAll("'","''")+"'";
const remote=process.argv.includes("--remote");
if(!remote)throw Error("Pass --remote to import into the configured class database.");
function execute(sql){
  const sqlPath=path.join(directory,"pending.sql");
  const input=sql.length>12000?(writeFileSync(sqlPath,sql,{mode:0o600}),["--file",sqlPath]):["--command",sql];
  const result=spawnSync(process.execPath,["--import",pathToFileURL(path.join(projectRoot,"scripts/sites-env.mjs")).href,path.join(projectRoot,"node_modules/wrangler/bin/wrangler.js"),"d1","execute","DB","--remote","--config",path.join(projectRoot,".cloudflare/production.json"),...input,"--json"],{cwd:projectRoot,encoding:"utf8",maxBuffer:16*1024*1024});
  if(result.status!==0)throw Error("Database operation failed; import progress is preserved.");
  // File imports can print progress lines before the JSON response.
  const output=result.stdout.trim();
  const start=output.search(/^\[\s*$/m);
  if(start<0)throw Error("Database returned an unexpected response; verify before retrying.");
  const parsed=JSON.parse(output.slice(start));
  if(parsed.some(item=>!item.success))throw Error("Database operation was not successful.");
  return parsed;
}
let folderCache;
const db={prepare(sql){let values=[];return {bind(...args){values=args;return this;},expanded(){let i=0;return sql.replace(/\?/g,()=>quote(values[i++]));},async first(){
  if(sql==="SELECT drive_id FROM drive_folders WHERE folder_key=?"&&folderCache)return folderCache.get(values[0])||null;
  return execute(this.expanded())[0]?.results?.[0]||null;
},async all(){return {results:execute(this.expanded())[0]?.results||[]};},async run(){const output=execute(this.expanded())[0];if(sql.startsWith("INSERT OR IGNORE INTO drive_folders")&&folderCache)folderCache.set(values[0],{drive_id:values[1]});return output;}};},async batch(statements){return execute(statements.map(s=>s.expanded()+";").join("\n"));}};

try{
  const manifest=await read(path.join(directory,"manifest.json"));
  // Materialize expiring connector download references before slow uploads begin.
  const downloads=manifest.filter(f=>f.size);
  for(let i=0;i<downloads.length;i+=6)await Promise.all(downloads.slice(i,i+6).map(async entry=>{
    const destination=path.join(directory,entry.id);
    if((await fs.stat(destination).catch(()=>null))?.size===entry.size)return;
    const target=new URL(entry.downloadUrl);
    if(target.protocol!=="https:"||!target.hostname.endsWith(".oaiusercontent.com"))throw Error("Unexpected download host.");
    const response=await fetch(target,{signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw Error("Download reference failed ("+response.status+"): "+entry.name);
    const bytes=Buffer.from(await response.arrayBuffer());
    if(bytes.length!==entry.size)throw Error("Incomplete source download: "+entry.name);
    await fs.writeFile(destination,bytes,{mode:0o600});
  }));
  console.log("Source downloads verified: "+downloads.length);
  const secrets=await read(path.join(projectRoot,".cloudflare/secrets.json"));
  const config={clientId:secrets.GOOGLE_DRIVE_CLIENT_ID,clientSecret:secrets.GOOGLE_DRIVE_CLIENT_SECRET,refreshToken:secrets.GOOGLE_DRIVE_REFRESH_TOKEN,rootId:secrets.GOOGLE_DRIVE_ROOT_ID};
  const schedules=await Promise.all([1,2].map(n=>read(path.join(projectRoot,`data/semester-${n}.json`))));
  const initializer=(await fs.readFile(path.join(projectRoot,"lib/archived-schedules.ts"),"utf8")).replace(/^import .*;\r?\n/gm,"");
  const source=`const semester1=${JSON.stringify(schedules[0])};const semester2=${JSON.stringify(schedules[1])};\n`+initializer;
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  const {ensureArchivedSchedules}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
  await ensureArchivedSchedules(db);
  const semester=await db.prepare("SELECT id,name FROM semesters WHERE name=?").bind(`Semester ${semesterNumber}`).first();
  if(!semester)throw Error(`Semester ${semesterNumber} is missing.`);
  const admin=await db.prepare("SELECT id FROM members WHERE role='admin' AND password_hash IS NOT NULL LIMIT 1").bind().first();
  if(!admin)throw Error("Class administrator is missing.");
  const courses=(await db.prepare("SELECT id,payload FROM records WHERE semester_id=? AND kind='courses'").bind(semester.id).all()).results.map(r=>({...r,...JSON.parse(r.payload)}));
  folderCache=new Map((await db.prepare("SELECT folder_key,drive_id FROM drive_folders").bind().all()).results.map(r=>[r.folder_key,{drive_id:r.drive_id}]));
  const aliases=semesterNumber===1?
    {"Kewarganegaraan":"Kewarganegaraan","Workshop Pengukuran Listrik":"Workshop Pengukuran Listrik","Rangkaian Elektronika":"Rangkaian Elektronika 1","Rangkaian Logika":"Rangkaian Logika 1","Praktikum Rangkaian Logika":"Praktikum Rangkaian Logika 1","Praktikum Rangkaian Elektronika":"Praktikum Rangkaian Elektronika 1","Pancasila":"Pancasila","Matematika":"Matematika - 1","Konsep Teknologi":"Konsep Teknologi","Pemrograman Dasar":"Pemrograman Dasar 1","Praktikum Pemrograman Dasar":"Praktikum Pemrograman Dasar 1"}:
    {"Workshop Instrumentasi & Telemetri":"Workshop Instrumentasi & Telemetri","Workshop Basis Data":"Workshop Basis Data","Praktikum Rangkaian Logika":"Praktikum Rangkaian Logika 2","Rangkaian Logika":"Rangkaian Logika 2","Praktikum Rangkaian Elektronika":"Praktikum Rangkaian Elektronika 2","Rangkaian Elektronika":"Rangkaian Elektronika 2","Praktikum Pemrograman Dasar":"Praktikum Pemrograman Dasar 2","Pemrograman Dasar":"Pemrograman Dasar 2","Matematika":"Matematika-2","Agama":"Agama"};
  for(const f of manifest)if(!courses.some(c=>c.title===aliases[f.course]))throw Error("Unmapped course: "+f.course);
  const storage=googleDriveStorage(config,db);
  const progressPath=path.join(directory,"progress.json");
  const progress=await read(progressPath).catch(()=>({rootId:config.rootId,files:{}}));
  if(progress.rootId!==config.rootId)throw Error("Storage root changed; refusing to reuse import progress.");
  const existing=await db.prepare("SELECT id,payload FROM records WHERE semester_id=? AND kind='modules'").bind(semester.id).all();
  const present=new Set(existing.results.map(r=>r.id));
  const skipped=[];
  let completed=0;
  for(const entry of manifest){
    if(!entry.size){skipped.push({id:entry.id,name:entry.name,reason:"Source file is empty (0 bytes)",url:entry.url});continue;}
    const moduleId=modulePrefix+entry.id;
    if(present.has(moduleId)){completed++;continue;}
    const course=courses.find(c=>c.title===aliases[entry.course]);
    if(progress.files[entry.id]){
      const stored=await storage.head(progress.files[entry.id].objectKey);
      if(!stored||stored.size!==entry.size)throw Error("Previously copied file is missing or has changed: "+entry.name);
    }else{
      const mime=moduleMime(entry.name);
      if(!mime||mime!==entry.mime)throw Error("Unsupported file type: "+entry.name);
      const destination=path.join(directory,entry.id);
      let bytes=await fs.readFile(destination).catch(()=>null);
      if(!bytes||bytes.length!==entry.size){
        if(!entry.downloadUrl)throw Error("Missing authenticated download reference: "+entry.name);
        const target=new URL(entry.downloadUrl);
        if(target.protocol!=="https:"||!target.hostname.endsWith(".oaiusercontent.com"))throw Error("Unexpected download host.");
        const response=await fetch(target,{signal:AbortSignal.timeout(60000)});
        if(!response.ok)throw Error("Download reference failed ("+response.status+"): "+entry.name);
        bytes=Buffer.from(await response.arrayBuffer());
        if(bytes.length!==entry.size)throw Error("Incomplete source download: "+entry.name);
        await fs.writeFile(destination,bytes,{mode:0o600});
      }
      if(!validSignature(new Uint8Array(bytes.subarray(0,16)),mime))throw Error("Source signature is invalid: "+entry.name);
      const result=await storage.put("modules/"+semester.id+"/"+moduleId,new File([bytes],entry.name,{type:mime}),mime,{semesterId:semester.id,semesterName:semester.name,courseId:course.id,courseName:course.title,fileName:entry.name});
      progress.files[entry.id]={...result,size:entry.size,name:entry.name,courseId:course.id};
      await save(progressPath,progress);
      const verified=await storage.head(result.objectKey);
      if(!verified||verified.size!==entry.size)throw Error("Uploaded file failed verification: "+entry.name);
    }
    console.log(JSON.stringify({copied:++completed,total:manifest.filter(f=>f.size).length,name:entry.name}));
  }
  const statements=[];
  for(const entry of manifest.filter(f=>f.size)){
    const id=modulePrefix+entry.id;
    if(present.has(id))continue;
    const uploaded=progress.files[entry.id],fileId=`s${semesterNumber}-drive-file-`+entry.id;
    const payload={title:cleanModuleTitle(entry.name.replace(/\.[^.]+$/,"")),description:`Arsip modul Semester ${semesterNumber}`,courseId:uploaded.courseId,url:"",fileId,fileName:entry.name,fileType:entry.mime,fileSize:entry.size,storagePath:uploaded.storagePath,sourceDriveId:entry.id};
    statements.push(db.prepare("INSERT OR IGNORE INTO records(id,semester_id,kind,payload) VALUES (?,?,'modules',?)").bind(id,semester.id,JSON.stringify(payload)));
    statements.push(db.prepare("INSERT OR IGNORE INTO module_files(id,module_id,object_key,name,mime,size,uploader_id,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(fileId,id,uploaded.objectKey,entry.name,entry.mime,entry.size,admin.id,Date.now()));
  }
  // A single D1 operation registers records only after all copies verify.
  if(statements.length)await db.batch(statements);
  const verification=await db.prepare("SELECT COUNT(*) AS total,SUM(f.size) AS bytes FROM module_files f JOIN records r ON r.id=f.module_id WHERE r.semester_id=? AND r.id LIKE ?").bind(semester.id,modulePrefix+"%").first();
  if(verification.total!==manifest.filter(f=>f.size).length)throw Error("Database import count does not match source manifest.");
  await save(path.join(directory,"result.json"),{semester,imported:verification.total,bytes:verification.bytes,skipped,verifiedAt:new Date().toISOString()});
  console.log(JSON.stringify({success:true,imported:verification.total,bytes:verification.bytes,skipped}));
}catch(error){
  // Never print request URLs, OAuth credentials, or arbitrary network exceptions.
  console.error(error?.name==="TypeError"?"Network request failed; progress is preserved.":String(error.message).replace(/https?:\/\/\S+/g,"[url]"));
  process.exitCode=1;
}
