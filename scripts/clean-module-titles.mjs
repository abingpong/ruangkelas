import fs from "node:fs/promises";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {projectRoot} from "./sites-env.mjs";
import {cleanModuleTitle} from "../lib/module-title.ts";

// Updates display titles only; source files and genuine lesson numbers stay intact.
const directory=path.join(projectRoot,"work/module-title-cleanup");
const apply=process.argv.includes("--apply");
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
function run(input){
  const result=spawnSync(process.execPath,["--import",pathToFileURL(path.join(projectRoot,"scripts/sites-env.mjs")).href,path.join(projectRoot,"node_modules/wrangler/bin/wrangler.js"),"d1","execute","DB","--remote","--config",path.join(projectRoot,".cloudflare/production.json"),...input,"--json"],{cwd:projectRoot,encoding:"utf8",maxBuffer:16*1024*1024});
  if(result.status!==0)throw Error("Database operation failed.");
  const output=result.stdout.trim(),start=output.search(/^\[\s*$/m);
  if(start<0)throw Error("Unexpected database response. Verify before retrying.");
  const rows=JSON.parse(output.slice(start));
  if(rows.some(r=>!r.success))throw Error("Database operation was not successful.");
  return rows;
}
try{
  await fs.mkdir(directory,{recursive:true});
  const rows=run(["--command","SELECT id,semester_id,payload FROM records WHERE kind='modules'"])[0].results;
  const changes=rows.flatMap(row=>{
    const payload=JSON.parse(row.payload);
    if(typeof payload.title!=="string")return [];
    const next=cleanModuleTitle(payload.title);
    return next&&next!==payload.title?[{...row,before:payload.title,after:next}]:[];
  });
  console.log(JSON.stringify({mode:apply?"apply":"preview",changes:changes.map(({id,before,after})=>({id,before,after}))}));
  if(!apply||!changes.length)process.exit(0);
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  await fs.writeFile(path.join(directory,stamp+"-backup.json"),JSON.stringify(changes,null,2),{mode:0o600});
  // Match the original payload to preserve concurrent edits by a class administrator.
  const sql=changes.map(r=>`UPDATE records SET payload=json_set(payload,'$.title',${quote(r.after)}) WHERE id=${quote(r.id)} AND kind='modules' AND payload=${quote(r.payload)};`).join("\n");
  const file=path.join(directory,stamp+".sql");await fs.writeFile(file,sql,{mode:0o600});
  run(["--file",file,"--yes"]);
  const verified=run(["--command","SELECT id,json_extract(payload,'$.title') AS title FROM records WHERE kind='modules'"])[0].results;
  const titles=new Map(verified.map(r=>[r.id,r.title]));
  if(changes.some(r=>titles.get(r.id)!==r.after))throw Error("Some titles changed concurrently; inspect the backup before retrying.");
  console.log(JSON.stringify({success:true,updated:changes.length}));
}catch{
  console.error("Title cleanup did not complete. Inspect the private backup and verify the database before retrying.");
  process.exitCode=1;
}
