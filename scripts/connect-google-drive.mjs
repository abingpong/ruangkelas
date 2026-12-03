import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {projectRoot} from './sites-env.mjs';

const privateDirectory=path.join(projectRoot,'.cloudflare');
const credentialsPath=process.argv[2]?path.resolve(process.argv[2]):path.join(privateDirectory,'google-oauth-client.json');
const secretsPath=path.join(privateDirectory,'secrets.json');
const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const save=async(file,value)=>{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(value,null,2)+'\n',{mode:0o600});};
async function setLocalVars(values){
  const file=path.join(projectRoot,'.dev.vars');
  let text=await fs.readFile(file,'utf8').catch(()=>'');
  for(const [key,value] of Object.entries(values)){
    const line=key+'='+JSON.stringify(value),expression=new RegExp('^'+key+'=.*$','m');
    text=expression.test(text)?text.replace(expression,()=>line):text.trimEnd()+'\n'+line+'\n';
  }
  await fs.writeFile(file,text,{mode:0o600});
}
async function google(url,token,init={}){
  const headers=new Headers(init.headers);headers.set('Authorization','Bearer '+token);
  const response=await fetch(url,{...init,headers,redirect:'error',signal:AbortSignal.timeout(30_000)});
  if(!response.ok){await response.body?.cancel();throw Error('Drive API belum siap ('+response.status+'). Aktifkan Google Drive API dan gunakan akun serta OAuth project yang benar.');}
  return response.json();
}
try{
  const json=await read(credentialsPath).catch(()=>{throw Error('Simpan unduhan OAuth client Google ke .cloudflare/google-oauth-client.json terlebih dahulu. Panduan: HOSTING.md.');});
  const client=json.web||json.installed;
  if(!client?.client_id||!client.client_secret||!String(client.client_id).endsWith('.apps.googleusercontent.com'))throw Error('Gunakan file JSON OAuth client Google, bukan service account atau API key.');
  const redirect='http://127.0.0.1:8977/google-drive/callback';
  if(json.web&&!client.redirect_uris?.includes(redirect))throw Error('Tambahkan Authorized redirect URI '+redirect+' pada OAuth client Google.');
  const state=randomBytes(24).toString('base64url'),verifier=randomBytes(32).toString('base64url');
  const authorize=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.search=new URLSearchParams({client_id:client.client_id,redirect_uri:redirect,response_type:'code',scope:'https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
  let accept,reject;
  const codePromise=new Promise((resolve,fail)=>{accept=resolve;reject=fail;});
  let settled=false;
  const server=http.createServer((request,response)=>{
    const url=new URL(request.url||'/',redirect);
    if(request.method!=='GET'||url.pathname!=='/google-drive/callback'){response.writeHead(404);response.end();return;}
    if(settled||url.searchParams.get('state')!==state){response.writeHead(400);response.end('Permintaan tidak valid.');return;}
    settled=true;
    if(url.searchParams.has('error')||!url.searchParams.get('code')){response.writeHead(400);response.end('Izin belum diberikan. Kembali ke terminal.');reject(Error('Izin Google Drive belum diberikan.'));return;}
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end('<!doctype html><html lang="id"><title>Ruang Kelas</title><body style="font:16px system-ui;padding:48px;background:#eae9e6;color:#30312f"><h1>Izin Google diterima.</h1><p>Kembali ke terminal untuk melihat hasil penyambungan Drive.</p></body></html>');
    accept(url.searchParams.get('code'));
  });
  await new Promise((resolve,fail)=>{server.once('error',fail);server.listen(8977,'127.0.0.1',resolve);});
  console.log('Masuk dengan akun Google pemilik penyimpanan kelas. Mahasiswa tidak perlu login Google.');
  console.log('Jika browser tidak terbuka, gunakan tautan ini:\n'+authorize.href);
  if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',authorize.href],{stdio:'ignore',windowsHide:true}).unref();
  const timer=setTimeout(()=>reject(Error('Login Google kedaluwarsa. Jalankan drive:connect kembali.')),5*60*1000);
  let code;
  try{code=await codePromise;}finally{clearTimeout(timer);server.close();}
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:client.client_id,client_secret:client.client_secret,code,code_verifier:verifier,redirect_uri:redirect,grant_type:'authorization_code'}),signal:AbortSignal.timeout(30_000)});
  const token=await response.json();
  if(!response.ok||!token.refresh_token||!token.access_token)throw Error('Google belum memberikan izin offline. Coba drive:connect lagi dan berikan izin menyimpan file.');
  const oldSecrets=await read(secretsPath).catch(()=>({}));
  let root;
  if(oldSecrets.GOOGLE_DRIVE_ROOT_ID){
    root=await google('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(oldSecrets.GOOGLE_DRIVE_ROOT_ID)+'?fields=id,name,mimeType,trashed',token.access_token);
    if(root.trashed||root.mimeType!=='application/vnd.google-apps.folder')throw Error('Pulihkan folder utama Ruang Kelas di Drive sebelum menyambungkan ulang.');
  }else{
    const query=new URLSearchParams({q:"trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='webkelasClass' and value='d4-tk-c' }",fields:'files(id,name)',pageSize:'10',orderBy:'createdTime'});
    const found=await google('https://www.googleapis.com/drive/v3/files?'+query,token.access_token);
    root=found.files?.[0];
    if(!root)root=await google('https://www.googleapis.com/drive/v3/files?fields=id,name',token.access_token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Ruang Kelas',mimeType:'application/vnd.google-apps.folder',appProperties:{webkelasClass:'d4-tk-c'}})});
  }
  const values={GOOGLE_DRIVE_CLIENT_ID:client.client_id,GOOGLE_DRIVE_CLIENT_SECRET:client.client_secret,GOOGLE_DRIVE_REFRESH_TOKEN:token.refresh_token,GOOGLE_DRIVE_ROOT_ID:root.id};
  delete oldSecrets.MODULE_STORAGE_TOKEN;
  await save(secretsPath,{...oldSecrets,...values});
  await setLocalVars(values);
  await save(path.join(privateDirectory,'drive-connection.json'),{rootId:root.id,rootName:root.name,connectedAt:new Date().toISOString(),scope:'drive.file'});
  console.log('Google Drive terhubung. Folder utama: '+root.name+'.');
  console.log('Folder semester dan mata kuliah akan dibuat saat unggahan pertama. Muat ulang server dev; hosting:deploy akan memasang kredensial ke Worker.');
}catch(error){console.error(error.message);process.exitCode=1;}
