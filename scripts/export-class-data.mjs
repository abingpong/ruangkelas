import fs from 'node:fs/promises';
import path from 'node:path';
import {Miniflare} from 'miniflare';
import {projectRoot} from './sites-env.mjs';

const tables=['members','semesters','records','completions','invitations','drive_folders','module_files','telegram_targets','telegram_deliveries','member_signatures'];
const quote=value=>value===null?'NULL':typeof value==='number'?String(value):"'"+String(value).replaceAll("'","''")+"'";
/** Private migration bundle: class records and password hashes, excluding active sessions. */
export async function exportLocalClass(){
  const config=JSON.parse(await fs.readFile(path.join(projectRoot,'scripts/local-db.json'),'utf8'));
  const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('export')}}",d1Databases:{DB:config.d1_databases[0].database_id},d1Persist:path.join(projectRoot,'.wrangler/state/v3/d1'),r2Buckets:{BUCKET:'ruang-kelas-modules'},r2Persist:path.join(projectRoot,'.wrangler/state/v3/r2'),cf:false});
  try{
    const db=await mf.getD1Database('DB');
    const results=await db.batch(tables.map(name=>db.prepare('SELECT * FROM "'+name+'"')));
    const data=Object.fromEntries(tables.map((table,i)=>[table,results[i].results]));
    if(!data.members.some(member=>member.role==='admin'&&member.password_hash))throw Error('Database lokal belum memiliki akun pengurus. Impor dihentikan.');
    const directory=path.join(projectRoot,'work/backups',new Date().toISOString().replace(/[:.]/g,'-'));
    await fs.mkdir(path.join(directory,'files'),{recursive:true});
    const sql=['-- Private class data. Contains password hashes; do not publish.'];
    for(const table of ['semesters','members','records','completions','invitations','drive_folders','module_files','telegram_targets','telegram_deliveries','member_signatures'])for(const row of data[table]){
      const columns=Object.keys(row),verb=table==='drive_folders'?'INSERT OR IGNORE':'INSERT';
      sql.push(verb+' INTO "'+table+'"('+columns.map(key=>'"'+key+'"').join(',')+') VALUES ('+columns.map(key=>quote(row[key])).join(',')+');');
    }
    const bucket=await mf.getR2Bucket('BUCKET');
    for(const file of data.module_files){
      if(file.object_key.startsWith('drive:'))continue;
      const object=await bucket.get(file.object_key);
      if(!object)throw Error('Berkas lokal tidak ditemukan untuk modul '+file.module_id+'. Impor dihentikan.');
      await fs.writeFile(path.join(directory,'files',file.id),new Uint8Array(await object.arrayBuffer()),{mode:0o600});
    }
    const files=data.module_files.map(file=>{
      const module=data.records.find(row=>row.id===file.module_id),payload=module?JSON.parse(module.payload):{};
      const course=data.records.find(row=>row.id===payload.courseId);
      return {...file,context:{semesterId:module?.semester_id,semesterName:data.semesters.find(row=>row.id===module?.semester_id)?.name,courseId:payload.courseId||'',courseName:course?JSON.parse(course.payload).title:'Umum',fileName:file.name}};
    });
    const summary=Object.fromEntries(tables.map(table=>[table,data[table].length]));
    await fs.writeFile(path.join(directory,'class-data.sql'),sql.join('\n')+'\n',{mode:0o600});
    await fs.writeFile(path.join(directory,'manifest.json'),JSON.stringify({createdAt:new Date().toISOString(),summary,driveFolders:data.drive_folders,files},null,2),{mode:0o600});
    return {directory,summary};
  }finally{await mf.dispose();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.join(projectRoot,'scripts/export-class-data.mjs'))console.log(JSON.stringify(await exportLocalClass(),null,2));
