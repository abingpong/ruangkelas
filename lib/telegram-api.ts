export class TelegramError extends Error{
  code:number;
  retryAfter:number;
  migrateTo?:string;
  constructor(code:number,retryAfter=60,migrateTo?:string){
    super("Telegram request failed");
    this.code=code;
    this.retryAfter=retryAfter;
    this.migrateTo=migrateTo;
  }
}
export async function telegramRequest<T>(token:string,method:"sendMessage"|"getChatMember",body:Record<string,unknown>):Promise<T>{
  let response:Response;
  try{response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}catch{throw new TelegramError(0);}
  const value=await response.json().catch(()=>null) as {ok?:boolean;result:T;error_code?:number;parameters?:{retry_after?:number;migrate_to_chat_id?:number}}|null;
  if(!response.ok||!value?.ok)throw new TelegramError(value?.error_code||response.status,value?.parameters?.retry_after||60,value?.parameters?.migrate_to_chat_id?String(value.parameters.migrate_to_chat_id):undefined);
  return value.result;
}
export function telegramReady(env:Cloudflare.Env){return Boolean(env.TELEGRAM_BOT_TOKEN&&env.TELEGRAM_WEBHOOK_SECRET&&env.TELEGRAM_BOT_USERNAME&&/^[A-Za-z0-9_]{5,32}$/.test(env.TELEGRAM_BOT_USERNAME));}
