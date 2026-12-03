import {env} from "cloudflare:workers";
import {digest,equalHash} from "../../../../lib/passwords";
import {isClassStudent} from "../../../../lib/class-roster";
import {telegramRequest} from "../../../../lib/telegram-api";
import {botWelcome,botActivated,botStopped,privateStatusMessage} from "../../../../lib/telegram-messages";
export const dynamic="force-dynamic";
type Chat={id:number;type:string};
type Message={chat:Chat;from?:{id:number};text?:string};
type Update={message?:Message;my_chat_member?:{chat:Chat;new_chat_member:{status:string}}};
export async function POST(request:Request){
  if(!env.DB||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_WEBHOOK_SECRET)return new Response("Unavailable",{status:503});
  if(!equalHash(request.headers.get("X-Telegram-Bot-Api-Secret-Token")||"",env.TELEGRAM_WEBHOOK_SECRET))return new Response("Forbidden",{status:403});
  if(Number(request.headers.get("content-length"))>32000)return new Response("Too large",{status:413});
  const raw=await request.text();if(raw.length>32000)return new Response("Too large",{status:413});
  let update:Update;try{update=JSON.parse(raw);if(!update||typeof update!=="object")throw Error();}catch{return new Response("Bad request",{status:400});}
  try{
    const db=env.DB;
    const membership=update.my_chat_member;
    if(membership&&["left","kicked"].includes(membership.new_chat_member.status))await db.prepare("UPDATE telegram_targets SET active=0 WHERE chat_id=?").bind(String(membership.chat.id)).run();
    const message=update.message;
    if(!message||message.chat?.type!=="private"||!Number.isSafeInteger(message.chat.id)||message.chat.id<=0||message.from?.id!==message.chat.id)return new Response("OK");
    const chatId=String(message.chat.id);
    const text=message.text||"";
    const addressed=text.match(/^\/[a-z]+@([A-Za-z0-9_]+)/i)?.[1];
    if(addressed&&addressed.toLowerCase()!==env.TELEGRAM_BOT_USERNAME?.toLowerCase())return new Response("OK");
    const start=text.match(/^\/start(?:@[A-Za-z0-9_]+)?(?:\s+([a-f0-9]{64}))?\s*$/);
    const stop=/^\/stop(?:@[A-Za-z0-9_]+)?\s*$/.test(text);
    const status=/^\/status(?:@[A-Za-z0-9_]+)?\s*$/.test(text);
    if(!start&&!stop&&!status)return new Response("OK");
    const reply=(value:string)=>telegramRequest(env.TELEGRAM_BOT_TOKEN!,"sendMessage",{chat_id:chatId,text:value,reply_markup:{inline_keyboard:[[{text:"Buka TKC 25 Sinau",url:"https://tekkomc.vercel.app"}]]}});
    if(status){
      await reply(await privateStatusMessage(db,chatId)||botWelcome);
      return new Response("OK");
    }
    if(stop){
      await db.batch([
        db.prepare("DELETE FROM telegram_links WHERE user_id IN (SELECT user_id FROM telegram_targets WHERE chat_id=? AND kind='private')").bind(chatId),
        db.prepare("UPDATE telegram_targets SET active=0 WHERE chat_id=? AND kind='private'").bind(chatId),
      ]);
      await reply(botStopped);
      return new Response("OK");
    }
    if(!start?.[1]){
      const known=await db.prepare("SELECT t.id,m.nrp FROM telegram_targets t JOIN members m ON m.id=t.user_id WHERE t.chat_id=? AND t.kind='private' AND m.password_hash IS NOT NULL AND m.must_change_password=0").bind(chatId).first<{id:string;nrp:string}>();
      if(known&&isClassStudent(known.nrp)){
        await db.prepare("UPDATE telegram_targets SET active=1 WHERE id=?").bind(known.id).run();
        await reply(botActivated);
      }else await reply(botWelcome);
      return new Response("OK");
    }
    const hash=await digest(start[1]);
    const link=await db.prepare("SELECT l.user_id,m.nrp FROM telegram_links l JOIN members m ON m.id=l.user_id WHERE l.token_hash=? AND l.kind='private' AND l.expires_at>? AND m.password_hash IS NOT NULL AND m.must_change_password=0").bind(hash,Date.now()).first<{user_id:string;nrp:string}>();
    if(!link||!isClassStudent(link.nrp)){await reply("Ups, tautan aktivasinya sudah kedaluwarsa atau pernah dipakai. 😅\nYuk, buat tautan baru dari lonceng Notifikasi di web, lalu tekan Start lagi!");return new Response("OK");}
    const other=await db.prepare("SELECT user_id FROM telegram_targets WHERE chat_id=? AND user_id!=?").bind(chatId,link.user_id).first();
    if(other){await reply("Chat Telegram ini sudah terhubung ke akun lain. 🔗\nGunakan akun Telegram milikmu sendiri atau minta bantuan pengurus, ya!");return new Response("OK");}
    const connected=await db.batch([
      db.prepare(`INSERT INTO telegram_targets(id,user_id,chat_id,kind,title,active,created_at)
        SELECT ?,?,?,'private','Chat pribadi',1,? WHERE EXISTS (SELECT 1 FROM telegram_links WHERE token_hash=? AND expires_at>?)
        ON CONFLICT(id) DO UPDATE SET chat_id=excluded.chat_id,active=1,created_at=excluded.created_at`)
        .bind("private:"+link.user_id,link.user_id,chatId,Date.now(),hash,Date.now()),
      db.prepare("DELETE FROM telegram_links WHERE token_hash=?").bind(hash),
    ]);
    if(connected[0].meta.changes)await reply(botActivated);
    return new Response("OK");
  }catch{
    console.error("Telegram webhook processing failed");
    return new Response("Retry later",{status:503});
  }
}
