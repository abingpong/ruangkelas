export function taskHasExpired(task:{due?:string},now=Date.now()){
  if(!task.due)return false;
  const deadline=Date.parse(task.due);
  return Number.isFinite(deadline)&&deadline<=now;
}

export type DeadlineUrgency = "critical" | "warning" | "normal" | "expired" | "none";

const tz = "Asia/Jakarta";
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz });
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz });
const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: tz });
const dayNameFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: tz });
const fullDateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz });

export function formatRelativeDeadline(due?: string, now = Date.now()): { label: string; urgency: DeadlineUrgency } {
  if (!due) return { label: "Tanpa deadline", urgency: "none" };
  const target = Date.parse(due);
  if (!Number.isFinite(target)) return { label: "Tanpa deadline", urgency: "none" };
  if (target <= now) return { label: "Deadline berakhir", urgency: "expired" };

  const diffMs = target - now;
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMinutes / 60);

  const timeStr = timeFmt.format(new Date(target));
  const targetDayKey = dayKeyFmt.format(new Date(target));
  const nowDayKey = dayKeyFmt.format(new Date(now));
  const tomorrowDayKey = dayKeyFmt.format(new Date(now + 86400000));

  if (targetDayKey === nowDayKey) {
    if (diffMinutes < 60) return { label: `Hari ini, ${timeStr} (${Math.max(1, diffMinutes)} mnt lagi)`, urgency: "critical" };
    if (diffHours < 12) return { label: `Hari ini, ${timeStr} (${diffHours} jam lagi)`, urgency: "critical" };
    return { label: `Hari ini, ${timeStr}`, urgency: "warning" };
  }

  if (targetDayKey === tomorrowDayKey) {
    return { label: `Besok, ${timeStr}`, urgency: diffHours < 18 ? "critical" : "warning" };
  }

  const diffDays = Math.round((Date.parse(targetDayKey) - Date.parse(nowDayKey)) / 86400000);
  const dateStr = dateFmt.format(new Date(target));
  if (diffDays > 1 && diffDays <= 7) {
    const dayName = dayNameFmt.format(new Date(target));
    return { label: `${dayName}, ${dateStr} (${diffDays} hari lagi)`, urgency: "normal" };
  }

  const fullDateStr = fullDateFmt.format(new Date(target));
  return { label: fullDateStr, urgency: "normal" };
}
