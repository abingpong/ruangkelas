"use client";
import type {ReactNode} from "react";
import {ArrowUpRight,BookOpen,CalendarDays,Check,Clock,ListTodo,Megaphone,Plus} from "lucide-react";
import {formatRelativeDeadline} from "../lib/task-deadlines";

type RecordItem={id:string;title:string;[key:string]:any};
type ScheduleItem=RecordItem & {day:string;start:string;end:string;room?:string};
type Props={
  me:{name:string;nrp:string};
  semesterControl:ReactNode;
  courses:RecordItem[];
  schedule:ScheduleItem[];
  tasks:RecordItem[];
  modules:RecordItem[];
  announcements:RecordItem[];
  completed:string[];
  busy:boolean;
  onTaskToggle:(id:string,done:boolean)=>void;
  onTaskOpen:(task:RecordItem)=>void;
  onTasks:(filter?:"all"|"pending"|"done")=>void;
  onSchedule:(day?:string)=>void;
  onModules:()=>void;
  onAnnouncements:()=>void;
  onAddTask?:()=>void;
};
const weekdays=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
const toMinutes=(time:string)=>{const [h,m]=(time||"").split(":").map(Number);return (h||0)*60+(m||0);};

export default function ClassDashboard(p:Props){
  const now=new Date();
  const today=new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"Asia/Jakarta"}).format(now);
  const date=new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"short",timeZone:"Asia/Jakarta"}).format(now);
  const current=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Jakarta"}).format(now);
  const currentMinutes=toMinutes(current);
  const sessions=p.schedule.filter(s=>s.day===today).sort((a,b)=>a.start.localeCompare(b.start));
  const hasLive=sessions.some(s=>currentMinutes>=toMinutes(s.start)&&currentMinutes<toMinutes(s.end));
  const nextSessionId=!hasLive?sessions.find(s=>currentMinutes<toMinutes(s.start))?.id:undefined;

  const upcoming=p.schedule.map(s=>{
    let offset=(weekdays.indexOf(s.day)-weekdays.indexOf(today)+7)%7;
    if(offset===0&&toMinutes(s.start)<toMinutes(current))offset=7;
    return {...s,distance:offset*1440+toMinutes(s.start)-toMinutes(current)};
  }).sort((a,b)=>a.distance-b.distance)[0];
  const pending=p.tasks.filter(t=>!p.completed.includes(t.id));
  const finished=p.tasks.length-pending.length;
  return <section className="compact-dashboard" aria-label="Ringkasan kelas">
    <div className="dashboard-welcome">
      <h1>Halo, <span>{p.me.name}.</span></h1>
      <div className="dashboard-meta"><p>{date}<span> · NRP {p.me.nrp}</span></p>{p.semesterControl}</div>
    </div>
    {p.announcements.length>0&&<div className="announcement-banner" onClick={p.onAnnouncements} role="button" tabIndex={0} onKeyDown={e=>(e.key==="Enter"||e.key===" ")&&p.onAnnouncements()}><Megaphone size={15} className="announcement-icon"/><span><strong>Pengumuman:</strong> {p.announcements[0]?.title}</span><ArrowUpRight size={14}/></div>}
    <div className="dashboard-stats" aria-label="Ringkasan semester">
      <button className="glass-card" onClick={()=>p.onSchedule()}><CalendarDays size={18}/><span><strong>{p.courses.length}</strong><small>Mata kuliah</small></span><ArrowUpRight size={14}/></button>
      <button className="glass-card" onClick={()=>p.onTasks("pending")}><ListTodo size={18}/><span><strong>{pending.length}</strong><small>Belum selesai</small></span><ArrowUpRight size={14}/></button>
      <button className="glass-card" onClick={p.onModules}><BookOpen size={18}/><span><strong>{p.modules.length}</strong><small>Modul tersedia</small></span><ArrowUpRight size={14}/></button>
    </div>
    <div className="dashboard-cards">
      <section className="panel glass-card dashboard-agenda">
        <div className="compact-card-heading"><div><CalendarDays size={17}/><h2>Jadwal hari ini</h2></div><span>{sessions.length} sesi</span></div>
        <div className="compact-card-content">
          {sessions.length?<div className="agenda-preview">{sessions.slice(0,3).map(s=>{
            const sStart=toMinutes(s.start),sEnd=toMinutes(s.end);
            const isLive=currentMinutes>=sStart&&currentMinutes<sEnd;
            const isPassed=currentMinutes>=sEnd;
            const isNext=s.id===nextSessionId;
            return <div className={"agenda-preview-row "+(isPassed?"agenda-passed ":"")+(isLive?"agenda-live ":"")} key={s.id}>
              <div className="agenda-time"><b>{s.start}</b><span>{s.end}</span></div>
              <div className="grow">
                <div className="agenda-header-line">
                  <h3 title={s.title}>{s.title}</h3>
                  {isLive?<span className="session-status-badge status-live"><span className="pulse-dot"/>Berlangsung</span>:isNext?<span className="session-status-badge status-upcoming">Berikutnya</span>:isPassed?<span className="session-status-badge status-passed">Selesai</span>:null}
                </div>
                <p>{s.room||"Ruangan belum diisi"}</p>
              </div>
            </div>;
          })}</div>:upcoming?<div className="upcoming-preview"><span>Hari ini tidak ada kuliah</span><h3 title={upcoming.title}>{upcoming.title}</h3><p><Clock size={13}/>{upcoming.day}, {upcoming.start}–{upcoming.end}<span> · {upcoming.room}</span></p><small>Jadwal berikutnya</small></div>:<div className="compact-empty"><CalendarDays size={23}/><div><h3>Belum ada jadwal.</h3><p>Jadwal semester akan muncul di sini.</p></div></div>}
        </div>
        <button className="compact-card-footer" onClick={()=>p.onSchedule()}><span>Lihat semua jadwal</span><ArrowUpRight size={15}/></button>
      </section>
      <section className="panel glass-card dashboard-tasks">
        <div className="compact-card-heading"><div><ListTodo size={17}/><h2>Tugas terdekat</h2></div>{p.onAddTask?<button className="round-button" aria-label="Tambah tugas" onClick={p.onAddTask}><Plus size={16}/></button>:<span>{pending.length} tugas</span>}</div>
        <div className="compact-card-content">
          {pending.length?<div className="task-preview">{pending.slice(0,3).map(t=>{
            const rel=formatRelativeDeadline(t.due,now.getTime());
            return <div className="task-preview-row" key={t.id}>
              <label className="task-check-target"><input type="checkbox" aria-label={"Tandai selesai: "+t.title} checked={false} disabled={p.busy} onChange={e=>p.onTaskToggle(t.id,e.target.checked)}/></label>
              <button className="task-preview-detail" onClick={()=>p.onTaskOpen(t)}>
                <h3 title={t.title}>{t.title}</h3>
                <p>{p.courses.find(c=>c.id===t.courseId)?.title||"Umum"}</p>
                <small className={rel.urgency==="critical"||rel.urgency==="expired"?"overdue":rel.urgency==="warning"?"urgent":""}>{rel.label}</small>
              </button>
              <ArrowUpRight size={14}/>
            </div>;
          })}</div>:<div className="compact-empty"><Check size={23}/><div><h3>{p.tasks.length?"Semua tugas selesai.":"Belum ada tugas."}</h3><p>{p.tasks.length?"Tugasmu semester ini sudah beres.":"Tugas yang ditambahkan ke kelas akan muncul di sini."}</p></div></div>}
        </div>
        <button className="compact-card-footer" onClick={()=>p.onTasks()}><span>Lihat semua tugas</span><small>{finished} selesai</small><ArrowUpRight size={15}/></button>
      </section>
    </div>
    <div className="dashboard-utilities">
      <button className="dashboard-announcement" onClick={p.onAnnouncements}><Megaphone size={16}/><span>{p.announcements[0]?.title||"Pengumuman kelas"}</span><ArrowUpRight size={13}/></button>
      <div>
        <a className="button secondary" href="https://ethol.pens.ac.id/" target="_blank" rel="noreferrer">ETHOL <ArrowUpRight size={14} aria-hidden="true"/></a>
        <a className="button secondary" href="https://online.mis.pens.ac.id/index.php" target="_blank" rel="noreferrer">Online MIS <ArrowUpRight size={14} aria-hidden="true"/></a>
      </div>
    </div>
  </section>;
}
