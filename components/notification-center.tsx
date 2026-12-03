"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowUpRight,Bell,ChevronDown,X} from "lucide-react";
import {Popover} from "radix-ui";
import {deadlineWib,reminderLabel,reminderStage} from "../lib/task-reminders";

type Task={id:string;title:string;due?:string;courseId?:string};
type Status={configured:boolean;connected:boolean};
export type SkemAlert={id:string;fileId:string;fileName:string;eventType:string;message:string;reason:string|null;readAt:number|null;createdAt:number};
type Props={tasks:Task[];completed:string[];courses:{id:string;title:string}[];now:number;announcements:{id:string;title:string;description?:string}[];skemNotifications?:SkemAlert[];onSkemRead?:(id?:string)=>void;onSkemOpen?:()=>void;onTaskOpen:(task:Task)=>void};

export default function NotificationDropdown({side,reminderCount,...props}:Props&{side:"right"|"bottom";reminderCount:number}){
  const [open,setOpen]=useState(false);
  const openingTask=useRef(false);
  const trigger=useRef<HTMLButtonElement>(null);

  useEffect(()=>{
    if(!open||!trigger.current)return;
    const button=trigger.current;
    const observer=new ResizeObserver(()=>{
      if(button.getClientRects().length===0)setOpen(false);
    });
    observer.observe(button);
    return()=>observer.disconnect();
  },[open]);

  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger asChild>
      <button ref={trigger} type="button" className="round-button notification-button" aria-label={"Lihat notifikasi kelas"+(reminderCount?", "+reminderCount+" pengingat tugas":"")}>
        <Bell size={18} aria-hidden="true"/>
        {reminderCount>0?<span className="notification-count" aria-hidden="true">{reminderCount>99?"99+":reminderCount}</span>:props.announcements.length>0&&<i/>}
      </button>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content
        className="notification-dropdown"
        aria-label="Notifikasi kelas"
        side={side}
        align={side==="right"?"start":"end"}
        sideOffset={10}
        collisionPadding={12}
        hideWhenDetached
        onCloseAutoFocus={event=>{
          if(openingTask.current)event.preventDefault();
          openingTask.current=false;
        }}
      >
        <div className="notification-heading">
          <h2>Notifikasi kelas</h2>
          <Popover.Close className="icon-button" aria-label="Tutup notifikasi"><X size={17}/></Popover.Close>
        </div>
        <NotificationCenter {...props} onTaskOpen={task=>{
          openingTask.current=true;
          trigger.current?.focus();
          setOpen(false);
          props.onTaskOpen(task);
        }}/>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}

function NotificationCenter({tasks,completed,courses,now,announcements,skemNotifications=[],onSkemRead,onSkemOpen,onTaskOpen}:Props){
  const [status,setStatus]=useState<Status|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[link,setLink]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/telegram",{signal:controller.signal}).then(async response=>{const body=await response.json() as Status & {error?:string;url?:string};if(!response.ok)throw Error(body.error||"Status Telegram belum dapat dibuka.");setStatus(body);}).catch(error=>{if(error.name!=="AbortError")setError(error.message);});
    return()=>controller.abort();
  },[]);
  async function refresh(){
    setBusy(true);setError("");
    try{const response=await fetch("/api/telegram");const body=await response.json() as Status & {error?:string;url?:string};if(!response.ok)throw Error(body.error||"Status belum dapat dimuat.");setStatus(body);}catch(error){setError(error instanceof Error?error.message:"Koneksi gagal.");}finally{setBusy(false);}
  }
  async function connect(action:string){
    setBusy(true);setError("");setLink("");setNotice("");
    try{const response=await fetch("/api/telegram",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const body=await response.json() as Status & {error?:string;url?:string};if(!response.ok)throw Error(body.error||"Telegram belum dapat dihubungkan.");if(body.url)setLink(body.url);else await refresh();}catch(error){setError(error instanceof Error?error.message:"Koneksi gagal.");}finally{setBusy(false);}
  }
  async function checkStatus(){
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/telegram",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"status"})});
      const body=await response.json() as Status & {error?:string;message?:string};
      if(typeof body.configured==="boolean"&&typeof body.connected==="boolean")setStatus({configured:body.configured,connected:body.connected});
      if(!response.ok)throw Error(body.error||"Status belum dapat dikirim.");
      setNotice(body.message||"Status diperbarui.");
    }catch(error){setError(error instanceof Error?error.message:"Koneksi gagal.");}finally{setBusy(false);}
  }
  const reminders=tasks.filter(task=>!completed.includes(task.id)&&reminderStage(task.due,now)).toSorted((a,b)=>Date.parse(a.due!)-Date.parse(b.due!));
  const unreadSkem=skemNotifications.filter(item=>!item.readAt);
  return <div className="notification-center">
    {skemNotifications.length>0&&<section className="notification-skem" aria-label="Notifikasi SKEM">
      <div className="notification-skem-heading">
        <h3>Verifikasi SKEM <span className="badge">{unreadSkem.length}</span></h3>
        {unreadSkem.length>0&&onSkemRead&&<button type="button" className="text-button" onClick={()=>onSkemRead()}>Tandai dibaca</button>}
      </div>
      {skemNotifications.slice(0,5).map(item=><button key={item.id} type="button" className={"reminder-card "+(item.readAt?"":"skem-unread")} onClick={()=>{if(!item.readAt)onSkemRead?.(item.id);onSkemOpen?.();}}>
        <span className="reminder-card-heading"><span className={"badge "+(item.eventType==="verified"?"success":"danger")}>{item.eventType==="verified"?"Telah Diverifikasi":"Ditolak"}</span><ArrowUpRight size={16}/></span>
        <b>{item.fileName}</b>
        <span>{item.message}</span>
        <small>{new Date(item.createdAt).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"})} WIB</small>
      </button>)}
    </section>}
    <section className="notification-reminders" aria-label="Pengingat deadline">
      <h3>Pengingat tugas <span className="badge">{reminders.length}</span></h3>
      {reminders.length?reminders.map(task=>{const stage=reminderStage(task.due,now)!;return <button className={"reminder-card reminder-"+stage} key={task.id} onClick={()=>onTaskOpen(task)}><span className="reminder-card-heading"><span className="badge">{reminderLabel(stage)}</span><ArrowUpRight size={16}/></span><b>{task.title}</b><span>{courses.find(course=>course.id===task.courseId)?.title||"Tugas kelas"}</span><small>{deadlineWib(task.due!)}</small></button>;}):<div className="notification-empty"><Bell size={17}/><p>Belum ada pengingat tugas.</p></div>}
    </section>
    {announcements.length>0&&<section className="notification-announcements"><h3>Pengumuman kelas</h3>{announcements.map(item=><article key={item.id}><b>{item.title}</b><p className="prewrap">{item.description}</p></article>)}</section>}
    <details className="telegram-settings">
      <summary>Pengingat Telegram <ChevronDown size={16} aria-hidden="true"/></summary>
      <div className="telegram-settings-body">
      {error&&<p className="auth-error" role="alert">{error}</p>}
      {notice&&<p className="telegram-status-notice" role="status">{notice}</p>}
      {!status&&!error&&<p role="status">Memuat status Telegram…</p>}
      {status&&<><p>{!status.configured?"Bot Telegram belum diaktifkan oleh pengelola.":status.connected?"Pengingat Telegram pribadi aktif. Pengingat tugas dan notifikasi verifikasi SKEM dikirim ke chat bot milikmu meskipun web ditutup.":"Aktifkan pengingat untuk menerima pesan tugas (H-3, H-1, deadline) dan notifikasi saat SKEM dipindahkan ke folder Telah Diverifikasi."}</p>
      {status.configured&&<><p>Hubungkan akun web milikmu, buka bot lewat tombol di bawah, lalu tekan Start di Telegram. Tugas yang sudah kamu tandai selesai tidak akan dikirim.</p><div className="notification-actions"><button className="secondary" disabled={busy} onClick={()=>connect("connect")}>{busy?"Memproses?":status.connected?"Hubungkan ulang Telegram":"Aktifkan pengingat Telegram"}</button><button className="secondary" disabled={busy} onClick={checkStatus}>Cek status</button>{status.connected&&<button className="secondary" disabled={busy} onClick={()=>connect("disconnect")}>Nonaktifkan pengingat</button>}</div>{link&&<div className="telegram-connect-link"><a className="button" href={link} target="_blank" rel="noreferrer">Buka bot dan tekan Start <ArrowUpRight size={15}/></a><small>Tautan berlaku 10 menit, sekali pakai. Jangan bagikan tautan ini.</small></div>}<p className="telegram-stop-hint">Kirim /status untuk mengecek status langsung di bot, atau /stop untuk berhenti. Akun yang sudah terhubung dapat mengirim /start untuk mengaktifkannya kembali.</p></>}
      </>}
      {error&&<button className="secondary" disabled={busy} onClick={refresh}>Coba lagi</button>}
      </div>
    </details>
  </div>;
}
