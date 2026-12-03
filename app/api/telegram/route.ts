import {env} from "cloudflare:workers";
import {getClassUser,sameOrigin,rateLimit} from "../../../lib/class-auth";
import {digest,randomToken} from "../../../lib/passwords";
import {TelegramError,telegramReady,telegramRequest} from "../../../lib/telegram-api";
import {privateStatusMessage} from "../../../lib/telegram-messages";
export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
  const user=await getClassUser();if(!user)return json({error:"Silakan masuk."},401);
  if(user.mustChangePassword)return json({error:"Ganti password sementara terlebih dahulu."},403);
  if(!env.DB)return json({error:"Database belum tersedia."},503);
  const target=await env.DB.prepare("SELECT active FROM telegram_targets WHERE id=? AND kind='private'").bind("private:"+user.userId).first<{active:number}>();
  return json({configured:telegramReady(env),connected:Boolean(target?.active)});
}
export async function POST(request:Request){
  const user=await getClassUser();if(!user)return json({error:"Silakan masuk."},401);
  if(user.mustChangePassword||!sameOrigin(request))return json({error:"Permintaan tidak diizinkan."},403);
  const db=env.DB;if(!db)return json({error:"Database belum tersedia."},503);
  const text=await request.text();if(text.length>1000)return json({error:"Data terlalu besar."},413);
  let body;try{body=JSON.parse(text);}catch{return json({error:"Data tidak valid."},400);}
  if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Data tidak valid."},400);
  if(body.action==="status"){
    const configured=telegramReady(env);
    const target=await db.prepare("SELECT chat_id,active FROM telegram_targets WHERE id=? AND kind='private'").bind("private:"+user.userId).first<{chat_id:string;active:number}>();
    if(!configured||!target)return json({configured,connected:Boolean(target?.active),statusSent:false,message:configured?"Telegram belum terhubung. Aktifkan pengingat dan tekan Start terlebih dahulu.":"Bot Telegram belum diaktifkan oleh pengelola."});
    if(!await rateLimit(db,"telegram-status:"+user.userId,3,60*1000))return json({error:"Status baru saja diminta. Tunggu sebentar agar chat tidak dibanjiri pesan."},429);
    const message=await privateStatusMessage(db,target.chat_id);
    if(!message)return json({error:"Akun Telegram belum dapat diverifikasi. Hubungkan ulang dari web."},403);
    try{
      await telegramRequest(env.TELEGRAM_BOT_TOKEN!,"sendMessage",{chat_id:target.chat_id,text:message,reply_markup:{inline_keyboard:[[{text:"Buka TKC 25 Sinau",url:"https://tekkomc.vercel.app"}]]}});
      return json({configured,connected:Boolean(target.active),statusSent:true,message:"Status sudah dikirim ke chat Telegram pribadimu."});
    }catch(error){
      if(error instanceof TelegramError&&error.code===403){
        await db.prepare("UPDATE telegram_targets SET active=0 WHERE id=?").bind("private:"+user.userId).run();
        return json({configured,connected:false,error:"Bot tidak bisa mengirim pesan. Buka blokir bot di Telegram, lalu hubungkan ulang."},409);
      }
      return json({error:"Status belum dapat dikirim ke Telegram. Coba lagi sebentar."},503);
    }
  }
  if(body.action==="disconnect"){
    await db.batch([
      db.prepare("UPDATE telegram_targets SET active=0 WHERE id=? AND kind='private'").bind("private:"+user.userId),
      db.prepare("DELETE FROM telegram_links WHERE user_id=?").bind(user.userId),
    ]);
    return json({ok:true});
  }
  if(body.action!=="connect")return json({error:"Pilihan tidak valid."},400);
  if(!telegramReady(env))return json({error:"Bot Telegram belum diaktifkan oleh pengelola."},503);
  if(!await rateLimit(db,"telegram-connect:"+user.userId,10,60*60*1000))return json({error:"Terlalu banyak permintaan. Coba lagi nanti."},429);
  const token=randomToken();
  await db.batch([
    db.prepare("DELETE FROM telegram_links WHERE user_id=? OR expires_at<=?").bind(user.userId,Date.now()),
    db.prepare("INSERT INTO telegram_links(token_hash,user_id,kind,expires_at) VALUES (?,?,'private',?)").bind(await digest(token),user.userId,Date.now()+10*60*1000),
  ]);
  return json({url:`https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${token}`});
}
