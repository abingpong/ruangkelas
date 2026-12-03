import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..');
const secretsPath=path.join(root,'.cloudflare/secrets.json');
const webhook='https://kelas.nabilsyahputra911.workers.dev/api/telegram/webhook';
const mode=process.argv[2]||'prepare';
async function main(){
  const secrets=JSON.parse(await fs.readFile(secretsPath,'utf8'));
  const token=secrets.TELEGRAM_BOT_TOKEN;
  if(typeof token!=='string'||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))throw Error('Tambahkan TELEGRAM_BOT_TOKEN dari BotFather ke .cloudflare/secrets.json terlebih dahulu.');
  async function api(method,body={}){
    let response;
    try{response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});}catch{throw Error('Telegram tidak dapat dihubungi. Token tidak ditampilkan.');}
    const value=await response.json();
    if(!response.ok||!value.ok)throw Error('Telegram menolak '+method+' (kode '+(value.error_code||response.status)+'). Periksa token dan koneksi.');
    return value.result;
  }
  const bot=await api('getMe');
  if(bot.username?.toLowerCase()!=='teknikkomputerc_bot')throw Error('Token bukan milik @TeknikKomputerC_Bot. Konfigurasi tidak diubah.');
  async function commands(){
    const scope={type:'all_private_chats'};
    await api('setMyCommands',{scope,commands:[{command:'start',description:'Aktifkan pengingat tugas pribadi'},{command:'status',description:'Cek status dan tugas terdekat'},{command:'stop',description:'Jeda pengingat otomatis'}]});
    const result=await api('getMyCommands',{scope});
    if(!['start','status','stop'].every(command=>result.some(item=>item.command===command)))throw Error('Menu perintah belum terverifikasi.');
  }
  if(mode==='prepare'){
    secrets.TELEGRAM_BOT_USERNAME=bot.username;
    secrets.TELEGRAM_WEBHOOK_SECRET||=randomBytes(32).toString('hex');
    await fs.writeFile(secretsPath,JSON.stringify(secrets,null,2)+'\n',{mode:0o600});
    const localPath=path.join(root,'.dev.vars');
    let local=await fs.readFile(localPath,'utf8').catch(()=>'');
    for(const key of ['TELEGRAM_BOT_TOKEN','TELEGRAM_BOT_USERNAME','TELEGRAM_WEBHOOK_SECRET']){
      local=local.replace(new RegExp('^'+key+'=.*(?:\\r?\\n|$)','gm'),'');
      local=local.trimEnd()+'\n'+key+'='+JSON.stringify(secrets[key])+'\n';
    }
    await fs.writeFile(localPath,local,{mode:0o600});
    console.log('Konfigurasi @'+bot.username+' siap. Jalankan hosting:migrate, hosting:deploy, lalu telegram:activate.');
  }else if(mode==='activate'){
    if(!secrets.TELEGRAM_WEBHOOK_SECRET)throw Error('Jalankan telegram:prepare terlebih dahulu.');
    const current=await api('getWebhookInfo');
    if(current.url&&current.url!==webhook)throw Error('Bot memakai webhook aplikasi lain. Aktivasi dihentikan agar koneksi lama tidak ditimpa.');
    await api('setWebhook',{url:webhook,secret_token:secrets.TELEGRAM_WEBHOOK_SECRET,allowed_updates:['message','my_chat_member'],max_connections:1});
    const verified=await api('getWebhookInfo');
    if(verified.url!==webhook)throw Error('Webhook belum terverifikasi.');
    await commands();
    console.log('Webhook @'+bot.username+' aktif. Mahasiswa dapat mengaktifkan chat pribadi melalui lonceng Notifikasi di web.');
  }else if(mode==='commands'){
    await commands();
    console.log('Menu /start, /status, dan /stop terverifikasi untuk chat pribadi @'+bot.username+'.');
  }else if(mode==='status'){
    const current=await api('getWebhookInfo');
    console.log(JSON.stringify({username:bot.username,webhookConfigured:current.url===webhook,pendingUpdates:current.pending_update_count,lastErrorAt:current.last_error_date||null}));
  }else throw Error('Pilih prepare, activate, commands, atau status.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
