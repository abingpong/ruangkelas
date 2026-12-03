import {deadlineWib,reminderStage} from "./task-reminders";
import {isClassStudent} from "./class-roster";

export const botWelcome="Halo, teman Tekkom! 👋\nAku siap bantu mengingatkan tugasmu supaya tidak kelewat. 📚\n\nYuk, aktifkan lewat web TKC 25 Sinau:\n1. Masuk ke akunmu.\n2. Buka lonceng Notifikasi.\n3. Pilih Aktifkan pengingat Telegram.\n4. Buka bot dari tautan tersebut, lalu tekan Start.\n\nSetelah terhubung, aku akan mengirim pengingat H-3, H-1, dan saat deadline. 🔔";
export const botActivated="Yeay, pengingat pribadimu sudah aktif! 🎉\n\nAku akan mengingatkanmu pada H-3, H-1, dan saat deadline dalam WIB, meskipun web ditutup. 🔔\nTugas yang sudah kamu tandai selesai tidak akan dikirim lagi. ✅\n\n/status — cek status dan tugas terdekat\n/stop — jeda pengingat\n/start — aktifkan kembali\n\nSemangat kuliahnya, kita cicil tugasnya bareng-bareng! 💪";
export const botStopped="Siap, pengingatmu sudah dijeda. 🔕\n\nAku tidak akan mengirim pengingat otomatis sampai kamu mengaktifkannya lagi.\nKapan pun siap, kirim /start ya! 😊\nKamu tetap bisa cek keadaan akun lewat /status.";

/** Never expose another account's status: resolve only this private chat and roster member. */
export async function privateStatusMessage(db:D1Database,chatId:string,now=Date.now()):Promise<string|null>{
  const target=await db.prepare("SELECT t.user_id,t.active,m.name,m.nrp FROM telegram_targets t JOIN members m ON m.id=t.user_id WHERE t.chat_id=? AND t.kind='private' AND m.password_hash IS NOT NULL AND m.must_change_password=0").bind(chatId).first<{user_id:string;active:number;name:string;nrp:string}>();
  if(!target||!isClassStudent(target.nrp))return null;
  const [rows,skemStats]=await Promise.all([
    db.prepare("SELECT r.payload FROM records r JOIN semesters s ON s.id=r.semester_id AND s.active=1 WHERE r.kind='tasks' AND NOT EXISTS (SELECT 1 FROM completions c WHERE c.task_id=r.id AND c.user_id=?)").bind(target.user_id).all<{payload:string}>(),
    db.prepare("SELECT SUM(CASE WHEN location_state='verified' THEN 1 ELSE 0 END) AS verified, SUM(CASE WHEN location_state='student' THEN 1 ELSE 0 END) AS pending FROM skem_files WHERE nrp=?").bind(target.nrp).first<{verified:number|null;pending:number|null}>().catch(()=>null),
  ]);
  const tasks=rows.results.map(row=>JSON.parse(row.payload) as {title:string;due?:string});
  const pending=tasks.filter(task=>!task.due||Date.parse(task.due)>now);
  const reminders=tasks.filter(task=>reminderStage(task.due,now));
  const nearest=pending.filter(task=>task.due&&Number.isFinite(Date.parse(task.due))).toSorted((a,b)=>Date.parse(a.due!)-Date.parse(b.due!))[0];
  const name=target.name.replace(/[\r\n]/g," ").slice(0,100);
  const skemLine=skemStats&&((skemStats.verified||0)+(skemStats.pending||0)>0)?`\n📁 Berkas SKEM: ${skemStats.verified||0} terverifikasi · ${skemStats.pending||0} di folder mahasiswa`:"";
  return `Halo, ${name}! 👋\nIni status pengingatmu saat ini:\n\n${target.active?"🟢 Pengingat otomatis aktif":"🔕 Pengingat otomatis dijeda"}\n📚 Tugas aktif belum selesai: ${pending.length}\n⏰ Tugas dalam jendela pengingat: ${reminders.length}${skemLine}\n\n${nearest?`📌 Tugas terdekat: ${nearest.title.slice(0,150)}\n🗓 Deadline: ${deadlineWib(nearest.due!)}`:"✅ Belum ada tugas aktif dengan deadline mendatang. Tetap pantau web untuk tugas baru, ya!"}\n\n🔔 Jadwal pengingat: H-3, H-1, dan saat deadline (WIB).\n${target.active?"Sudah selesai mengerjakan tugas? Tandai selesai di web supaya pengingatnya berhenti. ✅":"Mau diingatkan lagi? Kirim /start kapan saja. 😊"}`;
}
