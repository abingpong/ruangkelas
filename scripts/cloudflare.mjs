import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {projectRoot} from './sites-env.mjs';
import {exportLocalClass} from './export-class-data.mjs';
const directory=path.join(projectRoot,'.cloudflare');
const configPath=path.join(directory,'production.json');
const secretsPath=path.join(directory,'secrets.json');
const wrangler=path.join(projectRoot,'node_modules/wrangler/bin/wrangler.js');
const action=process.argv[2];
const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const quote=value=>value===null?'NULL':typeof value==='number'?String(value):"'"+String(value).replaceAll("'","''")+"'";
async function write(file,value){await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(value,null,2)+'\n',{mode:0o600});}
function run(args,{capture=false,environment={}}={}){
  const result=spawnSync(process.execPath,['--import',pathToFileURL(path.join(projectRoot,'scripts/sites-env.mjs')).href,wrangler,...args],{cwd:projectRoot,env:{...process.env,WRANGLER_SEND_METRICS:'false',...environment},encoding:'utf8',stdio:capture?['ignore','pipe','pipe']:'inherit',maxBuffer:32*1024*1024});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(capture?'Wrangler gagal. Pastikan sudah login lewat npm run hosting:login.':'Wrangler gagal; detail terdapat di atas.');
  return capture?JSON.parse(result.stdout.trim()):null;
}
async function configuration(){
  const config=await read(configPath).catch(()=>{throw Error('Konfigurasi produksi belum ada. Jalankan npm run hosting:setup setelah login.');});
  if(!/^[a-f0-9]{32}$/.test(config.account_id)||!config.d1_databases?.[0]?.database_id||config.d1_databases[0].database_id.startsWith('00000000'))throw Error('Konfigurasi Cloudflare belum lengkap.');
  return config;
}
async function storage(){
  const config=await configuration(),secrets=await read(secretsPath).catch(()=>({}));
  for(const key of ['GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET','GOOGLE_DRIVE_REFRESH_TOKEN','GOOGLE_DRIVE_ROOT_ID'])if(!secrets[key])throw Error('Google Drive belum terhubung. Jalankan npm run drive:connect.');
  return {config,secrets};
}
async function remoteRows(sql){const output=run(['d1','execute','DB','--remote','--config',configPath,'--command',sql,'--json'],{capture:true});return output[0]?.results||[];}
function remoteFolderDatabase(){
  return {prepare(sql){let values=[];const statement={bind(...items){values=items;return statement;},async first(){const rows=await remoteRows(expanded());return rows[0]||null;},async run(){await remoteRows(expanded());return {success:true};}};function expanded(){let index=0;return sql.replace(/\?/g,()=>quote(values[index++]));}return statement;}};
}
try{
  if(action==='login')run(['login']);
  else if(action==='setup'){
    const user=run(['whoami','--json'],{capture:true}),requested=process.argv[3];
    const account=requested?user.accounts.find(item=>item.id===requested):(user.accounts.length===1?user.accounts[0]:null);
    if(!account)throw Error('Pilih Account ID dari wrangler whoami lalu jalankan hosting:setup -- ACCOUNT_ID.');
    let config=await read(configPath).catch(()=>null);
    if(config&&config.account_id!==account.id)throw Error('Project terhubung ke akun lain. Konfigurasi tidak diubah.');
    const ownedConfig=Boolean(config);
    if(!config)config={name:'webkelas-d4tk-c',main:'../worker/index.ts',account_id:account.id,compatibility_date:'2026-05-15',compatibility_flags:['nodejs_compat'],workers_dev:true,vars:{},d1_databases:[],r2_buckets:[],observability:{enabled:false},triggers:{crons:['* * * * *','0 20 * * *']}};
    if(!config.d1_databases.length){
      const databases=run(['d1','list','--json'],{capture:true,environment:{CLOUDFLARE_ACCOUNT_ID:account.id}});
      const existing=databases.find(db=>db.name===config.name);
      if(existing&&!ownedConfig)throw Error('Database dengan nama '+config.name+' sudah ada. Hubungkan database yang benar sebelum melanjutkan.');
      if(existing){config.d1_databases=[{binding:'DB',database_name:existing.name,database_id:existing.uuid,migrations_dir:'../drizzle'}];await write(configPath,config);}
      else{
        await write(configPath,config);
        run(['d1','create',config.name,'--location','apac','--config',configPath,'--binding','DB','--update-config']);
        config=await read(configPath);config.d1_databases[0].migrations_dir='../drizzle';await write(configPath,config);
      }
    }
    console.log('Konfigurasi D1 siap. Lanjutkan hosting:migrate, hosting:import, lalu hosting:deploy.');
  }else if(action==='migrate'){
    await configuration();run(['d1','migrations','apply','DB','--remote','--config',configPath]);
  }else if(action==='import'){
    const {secrets}=await storage(),marker='deployment-local-import-v1';
    if((await remoteRows("SELECT id FROM records WHERE id='"+marker+"'")).length){console.log('Data lokal sudah diimpor. Data online tidak ditimpa.');process.exit(0);}
    const counts=await remoteRows('SELECT (SELECT COUNT(*) FROM members)+(SELECT COUNT(*) FROM records)+(SELECT COUNT(*) FROM semesters) AS total');
    if(counts[0]?.total!==0)throw Error('Database online sudah berisi data. Impor dihentikan agar tidak menimpa perubahan.');
    const backup=await exportLocalClass(),manifest=await read(path.join(backup.directory,'manifest.json'));
    const progressPath=path.join(directory,'import-progress.json');
    const progress=await read(progressPath).catch(()=>({files:{}}));
    const root=secrets.GOOGLE_DRIVE_ROOT_ID;
    if(progress.rootId&&progress.rootId!==root)throw Error('Migrasi yang belum selesai memakai folder Drive berbeda. Selesaikan dengan akun Drive yang sama.');
    progress.rootId=root;
    for(const folder of manifest.driveFolders||[])await remoteRows('INSERT OR IGNORE INTO drive_folders(folder_key,drive_id) VALUES ('+quote(folder.folder_key)+','+quote(folder.drive_id)+')');
    const {googleDriveStorage}=await import('../lib/google-drive-storage.ts');
    const drive=googleDriveStorage({clientId:secrets.GOOGLE_DRIVE_CLIENT_ID,clientSecret:secrets.GOOGLE_DRIVE_CLIENT_SECRET,refreshToken:secrets.GOOGLE_DRIVE_REFRESH_TOKEN,rootId:root},remoteFolderDatabase());
    const updates=[];
    for(const file of manifest.files){
      let uploaded=progress.files[file.id];
      if(file.object_key.startsWith('drive:')){
        if(!await drive.head(file.object_key))throw Error('File Drive tidak tersedia untuk modul '+file.module_id+'.');
        continue;
      }
      if(uploaded&&uploaded.sourceKey!==file.object_key)throw Error('Data lokal berubah selama migrasi. Periksa backup sebelum melanjutkan.');
      if(uploaded&&!await drive.head(uploaded.objectKey))uploaded=null;
      if(!uploaded){
        const bytes=await fs.readFile(path.join(backup.directory,'files',file.id));
        uploaded={...await drive.put(file.object_key,new File([bytes],file.name,{type:file.mime}),file.mime,file.context),sourceKey:file.object_key};
        progress.files[file.id]=uploaded;await write(progressPath,progress);
      }
      updates.push('UPDATE module_files SET object_key='+quote(uploaded.objectKey)+' WHERE id='+quote(file.id)+';');
      updates.push("UPDATE records SET payload=json_set(payload,'$.storagePath',"+quote(uploaded.storagePath)+') WHERE id='+quote(file.module_id)+';');
    }
    const importFile=path.join(backup.directory,'class-data.sql');
    updates.push("INSERT INTO records(id,semester_id,kind,payload) SELECT '"+marker+"',id,'settings','{\"title\":\"Impor data lokal\"}' FROM semesters ORDER BY rowid LIMIT 1;");
    await fs.appendFile(importFile,updates.join('\n')+'\n');
    run(['d1','execute','DB','--remote','--config',configPath,'--file',importFile,'--yes']);
    console.log('Data kelas dipindahkan: '+JSON.stringify(backup.summary)+'. Backup privat: '+backup.directory);
  }else if(action==='deploy'){
    await storage();
    if(!(await remoteRows("SELECT id FROM records WHERE id='deployment-local-import-v1'")).length)throw Error('Impor akun dan data lokal sebelum hosting:deploy agar database tidak terbuka dalam keadaan kosong.');
    const build=spawnSync(process.execPath,[path.join(projectRoot,'scripts/run-framework.mjs'),'build'],{cwd:projectRoot,stdio:'inherit',env:{...process.env,WEBKELAS_DEPLOY_TARGET:'cloudflare'}});
    if(build.status!==0)throw Error('Build produksi gagal.');
    run(['deploy','--config',path.join(projectRoot,'dist/server/wrangler.json'),'--secrets-file',secretsPath]);
  }else if(action==='backup'){
    await configuration();const target=path.join(projectRoot,'work/backups',new Date().toISOString().replace(/[:.]/g,'-')+'-remote.sql');
    await fs.mkdir(path.dirname(target),{recursive:true});run(['d1','export','DB','--remote','--config',configPath,'--output',target]);console.log('Backup database privat: '+target+'. File modul tetap berada di Google Drive.');
  }else throw Error('Pilih login, setup, migrate, import, deploy, atau backup.');
}catch(error){console.error(error.message);process.exitCode=1;}
