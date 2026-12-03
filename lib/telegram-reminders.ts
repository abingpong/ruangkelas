import {isClassStudent} from "./class-roster";
import {DEADLINE_GRACE_MS,reminderStage,reminderText} from "./task-reminders";
import {TelegramError,telegramReady,telegramRequest} from "./telegram-api";

type Target={id:string;user_id:string;chat_id:string;kind:string;nrp:string};
type Task={id:string;payload:string;course_title:string|null};
type Delivery={id:string;status:string;attempts:number;retry_at:number};

export async function sendTaskReminders(env:Cloudflare.Env,now=Date.now()){
  const db=env.DB;
  if(!db||!telegramReady(env))return {sent:0,failed:0};
  const [targets,tasks,completed,previous]=await Promise.all([
    db.prepare("SELECT t.id,t.user_id,t.chat_id,t.kind,m.nrp FROM telegram_targets t JOIN members m ON m.id=t.user_id WHERE t.active=1 AND t.kind='private' AND m.must_change_password=0 AND m.password_hash IS NOT NULL").all<Target>(),
    db.prepare("SELECT r.id,r.payload,json_extract(c.payload,'$.title') AS course_title FROM records r JOIN semesters s ON s.id=r.semester_id AND s.active=1 LEFT JOIN records c ON c.id=json_extract(r.payload,'$.courseId') AND c.kind='courses' WHERE r.kind='tasks' AND json_extract(r.payload,'$.due') IS NOT NULL").all<Task>(),
    db.prepare("SELECT c.user_id,c.task_id FROM completions c JOIN records r ON r.id=c.task_id AND r.kind='tasks' JOIN semesters s ON s.id=r.semester_id AND s.active=1").all<{user_id:string;task_id:string}>(),
    db.prepare("SELECT id,status,attempts,retry_at FROM telegram_deliveries WHERE due>=?").bind(now-DEADLINE_GRACE_MS).all<Delivery>(),
  ]);
  const done=new Set(completed.results.map(row=>row.user_id+":"+row.task_id));
  const deliveries=new Map(previous.results.map(row=>[row.id,row]));
  const candidates=tasks.results.flatMap(row=>{
    const task=JSON.parse(row.payload) as {title:string;due:string;url?:string};
    const stage=reminderStage(task.due,now);
    if(!stage)return [];
    const due=Date.parse(task.due);
    return targets.results.filter(target=>isClassStudent(target.nrp)&&!done.has(target.user_id+":"+row.id)).map(target=>({target,row,task,stage,due,id:[target.id,row.id,due,stage].join(":")}));
  }).sort((a,b)=>a.due-b.due);
  let sent=0,failed=0,processed=0;
  const chats=new Set<string>();
  for(const item of candidates){
    const old=deliveries.get(item.id);
    if(old&&(old.status==="sent"||old.attempts>=5||old.retry_at>now))continue;
    if(chats.has(item.target.chat_id))continue;
    if(processed>=10)break; // Bound API/database work on the Workers Free plan.
    const lease=crypto.randomUUID();
    const claimed=await db.prepare(`INSERT INTO telegram_deliveries(id,target_id,task_id,due,stage,status,attempts,lease_token,retry_at)
      SELECT ?,?,?,?,?,'sending',1,?,? WHERE EXISTS (SELECT 1 FROM records WHERE id=? AND kind='tasks' AND json_extract(payload,'$.due')=?)
      AND EXISTS (SELECT 1 FROM telegram_targets WHERE id=? AND active=1 AND kind='private' AND chat_id=?)
      AND NOT EXISTS (SELECT 1 FROM completions WHERE user_id=? AND task_id=?)
      ON CONFLICT(id) DO UPDATE SET status='sending',attempts=attempts+1,lease_token=excluded.lease_token,retry_at=excluded.retry_at
      WHERE telegram_deliveries.status!='sent' AND telegram_deliveries.attempts<5 AND telegram_deliveries.retry_at<=? RETURNING id`)
      .bind(item.id,item.target.id,item.row.id,item.due,item.stage,lease,now+5*60*1000,item.row.id,item.task.due,item.target.id,item.target.chat_id,item.target.user_id,item.row.id,now).first();
    if(!claimed)continue;
    processed++;chats.add(item.target.chat_id);
    try{
      await telegramRequest(env.TELEGRAM_BOT_TOKEN!,"sendMessage",{chat_id:item.target.chat_id,text:reminderText({...item.task,courseTitle:item.row.course_title||undefined},item.stage),link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:[[{text:"Buka TKC 25 Sinau",url:"https://tekkomc.vercel.app"}]]}});
      await db.prepare("UPDATE telegram_deliveries SET status='sent',sent_at=? WHERE id=? AND lease_token=?").bind(Date.now(),item.id,lease).run();
      sent++;
    }catch(error){
      const failure=error instanceof TelegramError?error:null;
      if(failure?.code===403)await db.prepare("UPDATE telegram_targets SET active=0 WHERE id=?").bind(item.target.id).run();
      if(failure?.migrateTo)await db.prepare("UPDATE telegram_targets SET chat_id=? WHERE id=?").bind(failure.migrateTo,item.target.id).run();
      await db.prepare("UPDATE telegram_deliveries SET status='failed',retry_at=? WHERE id=? AND lease_token=?").bind(now+Math.max(failure?.retryAfter||60,60)*1000,item.id,lease).run();
      failed++;
      // Never log the Telegram request URL or exception: they can contain the bot token.
      console.error("Telegram reminder failed",JSON.stringify({code:failure?.code||0}));
      if(failure?.code===401)break;
    }
  }
  return {sent,failed};
}
