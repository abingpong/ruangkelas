"use client";
import type {ReactNode} from "react";
import {MapPin,Search,UserRound} from "lucide-react";
type Session={id:string;title:string;day:string;start:string;end:string;room?:string;lecturerId?:string;[key:string]:any};
type Props={records:Session[];lecturers:{id:string;title:string}[];renderActions:(session:Session)=>ReactNode};
const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
const toMinutes=(time:string)=>{const [h,m]=(time||"").split(":").map(Number);return (h||0)*60+(m||0);};

export default function WeeklySchedule({records,lecturers,renderActions}:Props){
  const now=new Date();
  const today=new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"Asia/Jakarta"}).format(now);
  const current=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Jakarta"}).format(now);
  const currentMinutes=toMinutes(current);
  const names=new Map(lecturers.map(lecturer=>[lecturer.id,lecturer.title]));
  const groups=days.map(day=>({day,sessions:records.filter(session=>session.day===day).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))})).filter(group=>group.sessions.length);
  if(!groups.length)return <div className="panel empty"><Search size={26}/><h3>Tidak ada jadwal yang cocok.</h3><p>Coba nama hari, mata kuliah, dosen, atau ruangan lain.</p></div>;
  return <div className="schedule-by-day">{groups.map(({day,sessions})=>{
    const isToday=day===today;
    const hasLive=isToday&&sessions.some(s=>currentMinutes>=toMinutes(s.start)&&currentMinutes<toMinutes(s.end));
    const nextSessionId=isToday&&!hasLive?sessions.find(s=>currentMinutes<toMinutes(s.start))?.id:undefined;
    return <section key={day} className={"panel schedule-day "+(isToday?"is-today":"")} aria-labelledby={"schedule-day-"+days.indexOf(day)}>
      <header className="schedule-day-heading"><div><h2 id={"schedule-day-"+days.indexOf(day)}>{day}</h2>{isToday&&<span className="schedule-today">Hari ini</span>}</div><span>{sessions.length} sesi</span></header>
      <ol className="schedule-day-sessions">{sessions.map(session=>{
        const isLive=isToday&&currentMinutes>=toMinutes(session.start)&&currentMinutes<toMinutes(session.end);
        const isPassed=isToday&&currentMinutes>=toMinutes(session.end);
        const isNext=isToday&&session.id===nextSessionId;
        return <li key={session.id} className={"schedule-session "+(isPassed?"schedule-passed ":"")+(isLive?"schedule-live ":"")}>
          <div className="schedule-session-time" aria-label={session.start+" sampai "+session.end+" WIB"}><time dateTime={session.start}>{session.start}</time><span aria-hidden="true"/><time dateTime={session.end}>{session.end}</time></div>
          <div className="schedule-session-content">
            <div className="agenda-header-line">
              <h3>{session.title}</h3>
              {isLive?<span className="session-status-badge status-live"><span className="pulse-dot"/>Berlangsung</span>:isNext?<span className="session-status-badge status-upcoming">Berikutnya</span>:isPassed?<span className="session-status-badge status-passed">Selesai</span>:null}
            </div>
            <p className="schedule-lecturer"><UserRound size={13}/><span>{names.get(session.lecturerId||"")||"Dosen belum dipilih"}</span></p>
            <p className="schedule-room"><MapPin size={13}/><span>{session.room||"Ruangan belum diisi"}</span></p>
          </div>
          {renderActions(session)}
        </li>;
      })}</ol>
    </section>;
  })}</div>;
}
