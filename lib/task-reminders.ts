import {submissionSummary,type TaskSubmission} from "./task-submission";
export const DAY_MS=24*60*60*1000;
export const DEADLINE_GRACE_MS=15*60*1000;
export type ReminderStage="h3"|"h1"|"deadline";
export function reminderStage(due:string|undefined,now=Date.now()):ReminderStage|null{
  if(!due)return null;
  const deadline=Date.parse(due);
  if(!Number.isFinite(deadline))return null;
  const remaining=deadline-now;
  if(remaining < -DEADLINE_GRACE_MS||remaining>3*DAY_MS)return null;
  return remaining<=0?"deadline":remaining<=DAY_MS?"h1":"h3";
}
export const reminderLabel=(stage:ReminderStage)=>stage==="deadline"?"Waktunya mengumpulkan":stage==="h1"?"Deadline kurang dari 1 hari":"Deadline kurang dari 3 hari";
export const deadlineWib=(due:string)=>new Date(due).toLocaleString("id-ID",{dateStyle:"full",timeStyle:"short",timeZone:"Asia/Jakarta"})+" WIB";
export function reminderText(task:{title:string;due:string;courseTitle?:string;url?:string}&TaskSubmission,stage:ReminderStage){
  const heading=stage==="deadline"?"🚨 DEADLINE TUGAS SEKARANG":stage==="h1"?"⏰ PENGINGAT TUGAS H-1":"🔔 PENGINGAT TUGAS H-3";
  const instructions=submissionSummary(task);
  let submission=instructions?"\n\nPengumpulan: "+instructions:"";
  try{if(task.url&&["https:","http:"].includes(new URL(task.url).protocol))submission+="\n\n📤 Tautan pengumpulan:\n"+task.url.slice(0,500);}catch{}
  const greeting=stage==="deadline"?"Waktunya mengumpulkan, teman Tekkom! Sudah terkirim belum? 👀":stage==="h1"?"Hai! Deadline-nya kurang dari 24 jam lagi. Yuk, cek dan rapikan tugasmu! 💪":"Hai, teman Tekkom! Ada tugas yang deadline-nya kurang dari 3 hari lagi. Kita cicil dari sekarang, yuk! 😊";
  return `${heading}\n\n${greeting}\n\n📚 ${task.title.slice(0,150)}\n🏫 Mata kuliah: ${(task.courseTitle||"Tugas kelas").slice(0,150)}\n🗓 Deadline: ${deadlineWib(task.due)}${submission}\n\n${stage==="deadline"?"Pastikan pengumpulannya berhasil, ya. Kalau sudah, tandai selesai di web! ✅":"Kalau sudah dikumpulkan, tandai selesai di web agar tidak diingatkan lagi. ✅"}`;
}
