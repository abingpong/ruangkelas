"use client";
import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useState} from "react";
import {authDestination,classPageFromPath,classPath} from "../lib/class-routes";
import {installGuestDemo} from "../lib/guest-demo";
import {Eye,BookOpen,LayoutDashboard,ListTodo,FileText,FileCheck2,PenLine,CalendarDays,Users,Activity,Settings,Plus,Search,ArrowUpRight,GraduationCap,LogOut,ChevronRight,ChevronLeft,PanelLeftOpen,X,FolderOpen,Trash2,Pencil,Megaphone,Sun,Moon} from "lucide-react";
import ClassDashboard from "../components/class-dashboard";
import ClassSkeleton from "../components/class-skeleton";
import LecturerAvatar from "../components/lecturer-avatar";
import WeeklySchedule from "../components/weekly-schedule";
import ProfilePasswordForm from "../components/profile-password-form";
import PasswordResetControl from "../components/password-reset-control";
import {RECOVERY_ADMIN_NRP} from "../lib/password-recovery";
import {submissionSummary} from "../lib/task-submission";
import {taskHasExpired,formatRelativeDeadline} from "../lib/task-deadlines";
import {useDeadlineClock} from "../lib/use-deadline-clock";
import SearchSelect from "../components/search-select";
import GlobalSearch from "../components/global-search";
import CoverMaker from "../components/cover-maker";
import RecordEditor from "../components/record-editor";
import {ModuleForm,ModulePreview} from "../components/module-manager";
import {fileSize} from "../lib/module-files";
import SlidingNavigation from "../components/sliding-navigation";
import MobileNavigation from "../components/mobile-navigation";
import InstallApp from "../components/install-app";
import CourseFilter from "../components/course-filter";
import NotificationDropdown,{type SkemAlert} from "../components/notification-center";
import {reminderStage} from "../lib/task-reminders";
import {useAnimatedModal} from "../hooks/use-animated-modal";
import {useClassTheme} from "../hooks/use-class-theme";
import {consumeClassEntry} from "../lib/login-transition";
import SkemMonitor from "../components/skem-monitor";
import SkemVerification from "../components/skem-verification";
import SkemSignatureEditor from "../components/skem-signature-editor";
const SkemGenerator=lazy(()=>import("../components/skem-generator"));
const navigation=[["dashboard","Dashboard",LayoutDashboard],["tasks","Tugas",ListTodo],["modules","Modul",BookOpen],["schedule","Jadwal",CalendarDays],["lecturers","Kontak dosen",Users],["cover","Template Cover",FileText],["skem","SKEM Template",PenLine],["skem-verification","Verifikasi SKEM",FileCheck2],["skem-monitor","Monitoring SKEM",Activity]] as const;
const labels:Record<string,string>={courses:"Mata kuliah",tasks:"Tugas",modules:"Modul pembelajaran",schedule:"Jadwal kuliah",lecturers:"Kontak dosen",announcements:"Pengumuman"};
const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
const fmt=(v:string)=>v?new Date(v).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}):"Tanpa deadline";
function safeUrl(v:string){try{const u=new URL(v);return ["http:","https:"].includes(u.protocol)?u.href:undefined;}catch{return undefined;}}
export default function ClassApp({initialPage="dashboard",guest=false}:{initialPage?:string;guest?:boolean}){
// Must run before any child effect fetches: the demo answers every /api call in the browser.
if(guest)installGuestDemo();
const [data,setData]=useState<any>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[semester,setSemester]=useState(""),[query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[toast,setToast]=useState("");
const [{page,moved},setSection]=useState({page:initialPage,moved:false});
const [modal,setModal]=useAnimatedModal<any>();
const [skemOpened,setSkemOpened]=useState(initialPage==="skem");
const [skemNotifications,setSkemNotifications]=useState<SkemAlert[]>([]);
const [courseFilters,setCourseFilters]=useState<Record<string,string>>({});
const [sidebarExpanded,setSidebarExpanded]=useState(false);
const [entryStage,setEntryStage]=useState<"idle"|"skeleton"|"reveal">("idle");
const classEntry=entryStage!=="idle";
const pageIsLoading=loading||(entryStage==="skeleton"&&!error);
const {theme,toggleTheme}=useClassTheme();
const now=useDeadlineClock(data?.records);
useLayoutEffect(()=>{
  if(consumeClassEntry()&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)setEntryStage("skeleton");
},[]);
useEffect(()=>{
  if(entryStage!=="skeleton")return;
  const timer=window.setTimeout(()=>setEntryStage(current=>current==="skeleton"?"reveal":current),460);
  return()=>window.clearTimeout(timer);
},[entryStage]);
useEffect(()=>{
  if(entryStage!=="reveal"||loading)return;
  const timer=window.setTimeout(()=>setEntryStage("idle"),640);
  return()=>window.clearTimeout(timer);
},[entryStage,loading]);
useEffect(()=>{
  const onKeyDown=(e:KeyboardEvent)=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!document.querySelector(".app-install-dialog")){
      e.preventDefault();
      setModal((current:any)=>current?.type==="search"?null:{type:"search"});
    }
  };
  window.addEventListener("keydown",onKeyDown);
  return()=>window.removeEventListener("keydown",onKeyDown);
},[setModal]);
const go=useCallback((p:string,push=true)=>{const path=classPath(p);if(push&&window.location.pathname!==path)window.history.pushState(null,"",path);if(p==="skem")setSkemOpened(true);setEntryStage("idle");setSection(current=>current.page===p?current:{page:p,moved:true});setModal(null);setQuery("");setFilter("all");setCourseFilters({});document.querySelector(".workspace main")?.scrollTo({top:0,left:0,behavior:"auto"});},[setModal]);
useEffect(()=>{const onPopState=()=>{const p=classPageFromPath(window.location.pathname);if(p)go(p,false);};window.addEventListener("popstate",onPopState);return()=>window.removeEventListener("popstate",onPopState);},[go]);
useEffect(()=>{load();},[]);
useEffect(()=>{if(!modal)return;const previous=document.activeElement as HTMLElement;const dialog=document.querySelector(".dialog") as HTMLElement;const focusable=()=>Array.from(dialog?.querySelectorAll<HTMLElement>("button:not(:disabled),input:not([type=hidden]):not(:disabled),textarea:not(:disabled),a[href]")||[]);(dialog?.querySelector<HTMLElement>("[data-autofocus]")||focusable()[0])?.focus();const onKey=(e:KeyboardEvent)=>{if(e.defaultPrevented||document.querySelector(".app-install-dialog"))return;if(e.key==="Escape"&&!busy)setModal(null);if(e.key==="Tab"){const list=focusable();const first=list[0],last=list[list.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener("keydown",onKey);return()=>{document.removeEventListener("keydown",onKey);previous?.focus();};},[modal,busy]);
useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),3500);return()=>clearTimeout(t);},[toast]);
const loadSkemNotifications=useCallback(async()=>{try{const r=await fetch("/api/skem/notifications");if(!r.ok)return;const d=await r.json() as {notifications?:SkemAlert[]};if(Array.isArray(d.notifications))setSkemNotifications(d.notifications);}catch{}},[]);
const markSkemRead=useCallback(async(id?:string)=>{const now=Date.now();setSkemNotifications(current=>current.map(item=>(!id||item.id===id)&&!item.readAt?{...item,readAt:now}:item));try{await fetch("/api/skem/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"read",id})});}catch{}},[]);
async function load(refresh=false){if(!refresh)setLoading(true);try{const r=await fetch("/api/class");const d:any=await r.json();if(r.status===401||d.redirectTo){window.location.assign(authDestination(d.redirectTo==="/change-password"?"/change-password":"/login",window.location.pathname));return;}if(!r.ok)throw Error(d.error);setData(d);setSemester(s=>s||d.semesters.find((x:any)=>x.active)?.id||d.semesters[0]?.id||"");setError("");void loadSkemNotifications();}catch(e:any){setError(e.message);}finally{setLoading(false);}}
async function mutate(payload:any){setBusy(true);try{const r=await fetch("/api/class",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d:any=await r.json();if(r.status===401||d.redirectTo){window.location.assign(authDestination(d.redirectTo==="/change-password"?"/change-password":"/login",window.location.pathname));return false;}if(!r.ok)throw Error(d.error);setData(d);if(!semester&&d.semesters.length)setSemester(d.semesters[0].id);setToast(guest?"Tersimpan di simulasi (tidak dikirim ke server)":"Perubahan tersimpan");if(payload.action==="save"&&["tasks","modules"].includes(payload.kind)){setCourseFilters({});setQuery("");setFilter("all");}return true;}catch(e:any){setToast(e.message);return false;}finally{setBusy(false);}}
async function logout(){setBusy(true);try{const r=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(!r.ok)throw Error();window.location.assign("/login");}catch{setToast("Gagal keluar. Coba lagi.");setBusy(false);}}
const admin=data?.me?.role==="admin",all=(data?.records||[]).filter((r:any)=>r.semester_id===semester),items=(kind:string)=>{const result=all.filter((r:any)=>r.kind===kind);return kind==="schedule"?result.sort((a:any,b:any)=>days.indexOf(a.day)-days.indexOf(b.day)||(a.start||"").localeCompare(b.start||"")):result;},done=(id:string)=>data?.completed?.includes(id),course=(id:string)=>items("courses").find((c:any)=>c.id===id)?.title||"Umum",sem=data?.semesters.find((s:any)=>s.id===semester);
const myCourses=items("courses").filter((c:any)=>c.pjNrp===data?.me?.nrp);
const skemVerifier=items("lecturers").find((lecturer:any)=>/\banom\b/i.test(lecturer.title))?.title||(data?.records||[]).find((record:any)=>record.kind==="lecturers"&&/\banom\b/i.test(record.title))?.title||(data?.lecturerDirectory?.lecturers||[]).find((lecturer:any)=>/\banom\b/i.test(lecturer.displayName))?.displayName||"";
const canManageCourseRecords=admin||myCourses.length>0;
const canCreate=(kind:string)=>admin||kind==="tasks"||(kind==="modules"&&canManageCourseRecords);
const canManageRecord=(r:any)=>admin||(["tasks","modules"].includes(r.kind)&&myCourses.some((c:any)=>c.id===r.courseId));
const allTasks=items("tasks").sort((a:any,b:any)=>(a.due?Date.parse(a.due):Infinity)-(b.due?Date.parse(b.due):Infinity));
const tasks=allTasks.filter((task:any)=>!taskHasExpired(task,now));
const expiredTasks=allTasks.filter((task:any)=>taskHasExpired(task,now)&&canManageRecord(task));
const listedTasks=filter==="expired"?expiredTasks:tasks;
const searchableRecords=(data?.records||[]).filter((record:any)=>record.kind!=="tasks"||!taskHasExpired(record,now));
useEffect(()=>{if(modal?.type==="detail"&&modal.record?.kind==="tasks"&&taskHasExpired(modal.record,now)&&!(filter==="expired"&&canManageRecord(modal.record)))setModal(null);},[now,modal,filter,data]);
const pending=tasks.filter((t:any)=>!done(t.id));
const skemUnread=skemNotifications.filter(item=>!item.readAt).length;
const reminderCount=allTasks.filter((task:any)=>!done(task.id)&&reminderStage(task.due,now)).length+skemUnread;
const courseFilterKey=semester+":"+page;
const chosenCourse=courseFilters[courseFilterKey]||"";
const courseFilter=items("courses").some((c:any)=>c.id===chosenCourse)?chosenCourse:"";
const visible=(page==="tasks"?listedTasks:items(page)).filter((r:any)=>(r.title+" "+course(r.courseId)+" "+(r.description||"")+" "+(r.day||"")+" "+(r.room||"")+" "+(all.find((l:any)=>l.id===r.lecturerId)?.title||"")).toLowerCase().includes(query.toLowerCase())&&(!["tasks","modules"].includes(page)||!courseFilter||r.courseId===courseFilter)&&(page!=="tasks"||filter==="all"||filter==="expired"||(filter==="done"?done(r.id):!done(r.id))));
function empty(kind:string){return <div className="empty"><FolderOpen size={30}/><h3>Belum ada {labels[kind]?.toLowerCase()||"data"}</h3><p>{kind==="tasks"?"Tambahkan tugas untuk kelas.":canCreate(kind)?"Tambahkan informasi untuk mata kuliah yang kamu tangani.":"Informasi akan muncul setelah ditambahkan PJ atau pengurus."}</p>{canCreate(kind)&&<button className="secondary" onClick={()=>setModal({type:"record",kind})}><Plus size={16}/> Tambah {labels[kind]?.toLowerCase()}</button>}</div>;}
function actions(r:any){return canManageRecord(r)&&<span className="row-actions"><button aria-label={"Edit "+r.title} onClick={()=>setModal({type:"record",kind:r.kind,record:r})}><Pencil size={15}/></button><button aria-label={"Hapus "+r.title} onClick={()=>setModal({type:"delete",record:r})}><Trash2 size={15}/></button></span>;}
function taskRow(t:any){
  const expired=taskHasExpired(t,now),late=expired&&!done(t.id);
  const rel=formatRelativeDeadline(t.due,now);
  const badgeClass=late||expired?"danger":rel.urgency==="critical"||rel.urgency==="warning"?"warning":"";
  return <div className={"task-row "+(done(t.id)?"finished":"")} key={t.id}>
    <label className="task-check-target"><input type="checkbox" aria-label={"Tandai selesai: "+t.title} checked={done(t.id)} disabled={busy||expired} onChange={e=>mutate({action:"complete",taskId:t.id,done:e.target.checked})}/></label>
    <div className="grow"><button className="text-button task-title" onClick={()=>setModal({type:"detail",record:t})}>{t.title}</button><small>{course(t.courseId)}</small>{submissionSummary(t)&&<small>{submissionSummary(t)}</small>}</div>
    <span className={"badge "+badgeClass+(done(t.id)?" success":"")}>{expired?"Deadline berakhir":done(t.id)?"Selesai":rel.label}</span>
    {actions(t)}
  </div>;
}
function recordForm(m:any){
  const onlyAssignedCourses=!admin&&(m.kind==="modules"||(m.kind==="tasks"&&m.record));
  const courses=(onlyAssignedCourses?myCourses:items("courses")).map((c:any)=>({value:c.id,label:c.title}));
  if(m.kind==="modules")return <ModuleForm record={m.record} semesterId={semester} semesterName={sem?.name||""} courses={courses} admin={admin} onBusy={setBusy} onCancel={()=>setModal(null)} onSaved={async()=>{await load(true);setCourseFilters({});setQuery("");setModal(null);setToast(guest?"Modul tersimpan di simulasi":"Modul tersimpan");}}/>;
  return <RecordEditor kind={m.kind} record={m.record} semesterName={sem?.name||""} semesterId={semester} admin={admin} busy={busy} courses={courses} students={(data.students||[]).map((student:any)=>({value:student.nrp,label:student.name+" · "+student.nrp}))} lecturers={items("lecturers").map((lecturer:any)=>({value:lecturer.id,label:lecturer.title}))} lecturerReferences={(data.lecturerDirectory?.lecturers||[]).map((lecturer:any)=>({value:lecturer.displayName,label:lecturer.displayName}))} onCancel={()=>setModal(null)} onSubmit={async payload=>{const saved=await mutate({action:"save",kind:m.kind,id:m.record?.id,semesterId:semester,payload});if(saved)setModal(null);return saved;}}/>;
}
const semesterControl=<div className="semester-picker"><CalendarDays size={15}/><SearchSelect label="Pilih semester" value={semester} onChange={setSemester} placeholder="Pilih semester" options={(data?.semesters||[]).map((s:any)=>({value:s.id,label:s.name+(s.active?" · aktif":" · arsip")}))}/></div>;
function railButton(id:string,label:string,Icon:any){return <button key={id} data-nav-id={id} className={page===id?"selected":""} aria-label={label} title={label} aria-current={page===id?"page":undefined} onClick={()=>go(id)}><Icon size={19}/><span className="rail-label">{label}</span>{id==="tasks"&&pending.length>0&&<span className="nav-count">{pending.length}</span>}</button>;}
const brand=<a className="brand" href="/" onClick={e=>{e.preventDefault();go("dashboard");}}><span className="brand-icon"><GraduationCap size={22}/></span><span>TKC 25 Sinau<small>D4 Teknik Komputer C</small></span></a>;
const quickActions=(side:"right"|"bottom")=><>
  <button className="round-button theme-toggle" aria-label={theme==="dark"?"Ganti ke mode terang":"Ganti ke mode gelap"} title={theme==="dark"?"Mode terang":"Mode gelap"} onClick={toggleTheme}>{theme==="dark"?<Sun size={17}/>:<Moon size={17}/>}</button>
  <NotificationDropdown side={side} reminderCount={reminderCount} tasks={allTasks} completed={data?.completed||[]} courses={items("courses")} now={now} announcements={items("announcements")} skemNotifications={skemNotifications} onSkemRead={markSkemRead} onSkemOpen={()=>go("skem-verification")} onTaskOpen={task=>setModal({type:taskHasExpired(task,now)?"reminder-detail":"detail",record:{...task,kind:"tasks"}})}/>
</>;
const sidebarLabel=sidebarExpanded?"Ciutkan sidebar":"Lebarkan sidebar";
const demoNotice=guest&&<div className="notice guest-notice" role="note"><span><b>Mode demo.</b> Semua data di sini fiktif dan setiap perubahan hanya simulasi di browser ini: tidak ada yang dikirim ke server, Drive, atau Telegram.</span><a href="/login">Masuk dengan akun kelas</a></div>;
return <div className={"app "+(page==="dashboard"?"dashboard-view":"")} data-class-entry={classEntry||undefined}>
<div className="app-body" data-sidebar-expanded={sidebarExpanded}>
  <aside className="sidebar" aria-label="Navigasi kelas">
    <button type="button" className="sidebar-toggle" aria-label={sidebarLabel} title={sidebarExpanded?sidebarLabel:undefined} aria-expanded={sidebarExpanded} aria-controls="desktop-class-menu" onClick={()=>setSidebarExpanded(previous=>!previous)}>
      <span className="brand-icon" aria-hidden="true">
        <GraduationCap className="sidebar-brand-icon" size={21}/>
        <PanelLeftOpen className="sidebar-expand-icon" size={19}/>
      </span>
      <span className="sidebar-identity" aria-hidden="true">TKC 25 Sinau<small>D4 Teknik Komputer C</small></span>
      <ChevronLeft className="sidebar-chevron" size={17} aria-hidden="true"/>
    </button>
    <SlidingNavigation id="desktop-class-menu" active={page} className="rail-navigation" label="Menu kelas" trackPointer={sidebarExpanded}>
      <div className="rail-group" role="group" aria-label="Perkuliahan">
        <span className="rail-group-title" aria-hidden="true">Perkuliahan</span>
        {navigation.slice(0,5).map(([id,label,Icon])=>railButton(id,label,Icon))}
      </div>
      <div className="rail-group" role="group" aria-label="Template dan SKEM">
        <span className="rail-group-title" aria-hidden="true">Template dan SKEM</span>
        {navigation.slice(5).map(([id,label,Icon])=>railButton(id,label,Icon))}
      </div>
      <div className="sidebar-bottom"><div className="rail-group">
        {admin&&railButton("admin","Pengelolaan kelas",Settings)}
        <button aria-label={guest?"Keluar dari demo":"Keluar"} title={guest?"Keluar dari demo":"Keluar"} disabled={busy} onClick={logout}><LogOut size={19}/><span className="rail-label">{guest?"Keluar dari demo":"Keluar"}</span></button>
      </div></div>
    </SlidingNavigation>
    <div className="sidebar-actions">{quickActions("right")}</div>
  </aside>
  {!sidebarExpanded&&<span className="sidebar-hover-tooltip" aria-hidden="true">{sidebarLabel}</span>}
  <header className="topbar">
    <div className="header-start">{brand}</div>
    <button className="round-button header-search" aria-label="Cari di seluruh web (Ctrl+K)" title="Cari (Ctrl+K)" onClick={()=>setModal({type:"search"})}>
      <Search size={18}/><span>Cari di seluruh web</span><kbd className="search-kbd">Ctrl K</kbd>
    </button>
    <div className="header-actions">
      <div className="header-quick-actions">{quickActions("bottom")}</div>
      <InstallApp compact/>
      <button className="header-profile" aria-label="Buka profil saya" title={data?.me?.name||"Profil saya"} onClick={()=>go("profile")}>
        <span className="avatar">{(data?.me?.name||"M").split(" ").slice(0,2).map((n:string)=>n[0]).join("")}</span>
        {data?.me?.name&&<span className="header-profile-name">{data.me.name}</span>}<ChevronRight size={12}/>
      </button>
    </div>
  </header>
  <div className="workspace"><main aria-busy={pageIsLoading}><div key={page+":"+semester} hidden={page==="skem"&&!pageIsLoading&&!error} data-section-ready={!pageIsLoading&&!error?true:undefined} className={moved?"page-content page-enter":"page-content"}>{!pageIsLoading&&!error&&page!=="dashboard"&&<div className="context-strip"><span>Ruang belajar <ChevronRight size={12}/> {navigation.find(n=>n[0]===page)?.[1]||({admin:"Pengelolaan kelas",profile:"Profil saya"} as any)[page]}</span>{semesterControl}</div>}
{!pageIsLoading&&demoNotice}
{pageIsLoading?<ClassSkeleton/>:error?<div className="login-panel"><span className="brand-icon"><GraduationCap size={30}/></span><h1>Selamat datang di TKC 25 Sinau.</h1><p>Jadwal, tugas, dan materi kuliahmu dalam satu tempat.</p><div className="notice">{error}</div><a className="button" href="/login">Masuk ke kelas</a><button className="secondary" onClick={()=>load()}>Coba lagi</button></div>:<>
{page==="dashboard"&&<ClassDashboard key={semester} me={data.me} semesterControl={semesterControl} courses={items("courses")} schedule={items("schedule")} tasks={tasks} modules={items("modules")} announcements={items("announcements")} completed={data.completed} busy={busy} onTaskToggle={(id,done)=>{mutate({action:"complete",taskId:id,done});}} onTaskOpen={record=>setModal({type:"detail",record})} onTasks={(filter="all")=>{go("tasks");setFilter(filter);}} onSchedule={day=>{go("schedule");if(day)setQuery(day);}} onModules={()=>go("modules")} onAnnouncements={()=>setModal({type:"announcements"})} onAddTask={canCreate("tasks")?()=>setModal({type:"record",kind:"tasks"}):undefined}/>}
{["tasks","modules","schedule","lecturers"].includes(page)&&<><div className="page-heading"><div><h1>{labels[page]}</h1></div>{canCreate(page)&&<button onClick={()=>setModal({type:"record",kind:page})}><Plus size={17}/>Tambah {page==="lecturers"?"dosen":page==="schedule"?"jadwal":page==="modules"?"modul":"tugas"}</button>}</div><div className="toolbar"><label className="search"><Search size={18}/><input placeholder="Cari di halaman ini…" aria-label="Cari" value={query} onChange={e=>setQuery(e.target.value)}/></label>{page==="tasks"?<SearchSelect label="Filter tugas" value={filter} onChange={setFilter} options={[{value:"all",label:"Semua tugas aktif"},{value:"pending",label:"Belum selesai"},{value:"done",label:"Selesai"},...(canManageCourseRecords?[{value:"expired",label:"Kedaluwarsa"}]:[])]}/>:null}</div>{["tasks","modules"].includes(page)&&<CourseFilter courses={items("courses")} value={courseFilter} onChange={value=>setCourseFilters(previous=>({...previous,[courseFilterKey]:value}))}/>}<div className="filtered-results" key={page+":"+semester+":"+courseFilter+":"+filter}>{!(page==="tasks"?listedTasks:items(page)).length?(page==="tasks"&&filter==="expired"?<div className="panel empty"><FolderOpen size={30}/><h3>Belum ada tugas kedaluwarsa.</h3><p>Tugas yang kamu tangani akan muncul di sini setelah deadline berakhir.</p></div>:empty(page)):page==="schedule"?<WeeklySchedule records={visible} lecturers={items("lecturers")} renderActions={actions}/>:<section className={page==="modules"?"module-grid":"panel"}>{visible.length===0&&<div className="empty"><Search size={26}/><h3>Tidak ada hasil yang cocok</h3><p>Coba kata pencarian atau filter lain.</p></div>}{visible.map((r:any)=>page==="tasks"?taskRow(r):page==="modules"?<article className="module panel" key={r.id}><span className="mini-icon"><FileText size={24}/></span><small>{course(r.courseId)}</small><h3>{r.title}</h3><p>{r.description}</p>{r.fileName&&<small className="module-file-label"><FileText size={13}/>{r.fileName} · {fileSize(r.fileSize||0)}</small>}<div className="module-footer"><button className="module-preview-button" aria-label={"Preview materi: "+r.title} onClick={()=>setModal({type:"module-preview",record:r})}><Eye size={18} aria-hidden="true"/>Preview materi</button>{actions(r)}</div></article>:<div className="contact-row" key={r.id}><LecturerAvatar name={r.title} photo={r.photoUrl}/><div className="grow"><b>{r.title}</b><small>{r.description||items("schedule").filter((s:any)=>s.lecturerId===r.id).map((s:any)=>s.title).join(", ")||"Dosen pengampu"}</small></div><div>{!r.phone&&!r.email&&<span className="muted">Kontak belum ditambahkan</span>}{r.phone&&<a className="contact-link" href={"tel:"+r.phone.replace(/[^+0-9]/g,"")}>{r.phone}</a>}{r.email&&<a className="contact-link" href={"mailto:"+r.email}>{r.email}</a>}</div>{actions(r)}</div>)}</section>}</div><p className="footnote">{page==="tasks"?"Tugas otomatis disembunyikan saat deadline tercapai. Tanda selesai hanya berlaku untuk akunmu; ikuti cara pengumpulan dan bentuk tugas yang ditentukan PJ atau dosen.":page==="modules"?"PDF, gambar, teks, serta dokumen Google Drive dapat dipreview langsung di web.":page==="schedule"?"Waktu jadwal menggunakan WIB.":""}{page==="lecturers"&&<a href="https://tekkom.pens.ac.id/dosen-dan-staff/" target="_blank" rel="noreferrer">Referensi nama, gelar, dan foto: Teknik Komputer PENS <ArrowUpRight size={12}/></a>}</p></>}
{page==="skem-verification"&&<SkemVerification me={data.me} onStatusSynced={loadSkemNotifications} onOpenGenerator={()=>go("skem")}/>}
{page==="skem-monitor"&&<SkemMonitor nrp={data.me.nrp} onOpenVerification={()=>go("skem-verification")}/>}
{page==="admin"&&admin&&<>
  <div className="page-heading"><div><h1>Pengelolaan kelas</h1></div></div>
  <div className="class-management">
    <section className="panel padded semester-management">
      <div><h2>Semester & arsip</h2><p className="muted">Buat semester baru saat berganti perkuliahan. Data lama tetap tersimpan.</p>{data.semesters.map((s:any)=><div className="admin-row" key={s.id}><b className="grow">{s.name}</b>{s.active?<span className="badge success">Aktif</span>:<button className="secondary" disabled={busy} onClick={()=>mutate({action:"activate",id:s.id})}>Jadikan aktif</button>}</div>)}</div>
      <form className="inline-form" onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;const fd=new FormData(f);if(await mutate({action:"semester",name:fd.get("name"),copyFrom:fd.get("copy")?semester:undefined}))f.reset();}}><label className="semester-name-field">Semester baru<input name="name" required placeholder="Semester 4 ? Genap 2026/2027"/></label><button disabled={busy}><Plus size={17}/>Tambah</button>{semester&&<label className="check-label"><input name="copy" type="checkbox"/>Salin mata kuliah, dosen, dan jadwal semester terpilih</label>}</form>
    </section>
    <section className="panel padded course-management"><div className="management-heading"><h2>Mata kuliah</h2><span className="badge">{items("courses").length}</span></div><p className="muted">{sem?.name||"Pilih atau buat semester dahulu."}</p>{items("courses").map((c:any)=><div className="admin-row" key={c.id} id={"course-"+c.id} tabIndex={-1}><div className="grow"><b>{c.title}</b><small>{c.description}</small><small>PJ: {c.pjName||"Belum ditetapkan"}</small></div><button className="secondary" onClick={()=>setModal({type:"record",kind:"courses",record:c})}>Atur PJ</button>{actions(c)}</div>)}<button className="secondary" disabled={!semester} onClick={()=>setModal({type:"record",kind:"courses"})}><Plus size={16}/>Tambah mata kuliah</button></section>
    <section className="panel padded member-management"><div className="management-heading"><h2>Mahasiswa terdaftar</h2><span className="badge">{data.members.length}</span></div><p className="muted">Anggota D4 Teknik Komputer C.</p>{data.me.nrp===RECOVERY_ADMIN_NRP&&<p className="password-reset-hint">Lupa password dibantu setelah identitas pemilik akun kamu verifikasi. Buat tautan reset lalu kirim secara pribadi.</p>}{data.members.map((m:any)=><div className="admin-row" key={m.id} id={"member-"+m.id} tabIndex={-1}><div className="grow"><b>{m.name}</b><small>NRP {m.nrp}</small></div><span className="badge">{m.role==="admin"?"Pengurus":"Mahasiswa"}</span>{data.me.nrp===RECOVERY_ADMIN_NRP&&m.nrp!==RECOVERY_ADMIN_NRP&&<PasswordResetControl nrp={m.nrp} name={m.name}/>}</div>)}</section>
  </div>
</>}
{page==="profile"&&<><div className="page-heading"><div><h1>Profil saya</h1></div></div><div className="profile-layout"><form className="panel padded" onSubmit={async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));await mutate({action:"profile",...v});}}><h2>Data diri</h2><fieldset className="module-form-fields" disabled={busy}><label>Nama lengkap<input name="name" required defaultValue={data.me.name}/></label><label>NRP<input name="nrp" readOnly defaultValue={data.me.nrp}/></label><label>Kelas<input name="className" defaultValue={data.me.class_name}/></label><button disabled={busy}>Simpan profil</button></fieldset></form><ProfilePasswordForm busy={busy} onBusy={setBusy}/><div className="panel padded skem-profile-signature"><SkemSignatureEditor/></div></div></>}
{page==="cover"&&<CoverMaker me={data.me} students={data.students||[]} courses={items("courses")} lecturers={items("lecturers")} schedule={items("schedule")} referenceLecturers={(data.lecturerDirectory?.lecturers||[]).map((lecturer:any)=>lecturer.displayName)}/>}
</>}
</div>{data&&skemOpened&&<div hidden={page!=="skem"||pageIsLoading||Boolean(error)} data-section-ready className={moved?"page-content skem-page page-enter":"page-content skem-page"}>{demoNotice}<Suspense fallback={<p role="status">Membuka SKEM Template…</p>}><SkemGenerator me={data.me} verifierName={skemVerifier} active={page==="skem"} onOpenVerification={()=>go("skem-verification")}/></Suspense></div>}</main><footer className="app-footer"><span>TKC 25 Sinau</span><span>D4 Teknik Komputer C · PENS</span></footer></div></div><MobileNavigation page={page} modalType={modal?.type} pending={pending.length} busy={busy} onNavigate={go} onMore={()=>setModal({type:"navigation"})}/>{toast&&<div role="status" className="toast">{toast}</div>}{modal&&<div className={"modal-backdrop "+(modal.type==="navigation"?"navigation-backdrop":"")} onClick={e=>{if(e.target===e.currentTarget&&!busy)setModal(null);}}><section className={"dialog "+(modal.type==="module-preview"?"preview-dialog":modal.type==="search"?"search-dialog":modal.type==="navigation"?"navigation-dialog":"")} role="dialog" aria-modal="true" aria-label={modal.type==="navigation"?"Semua menu kelas":modal.type==="search"?"Cari di seluruh web":modal.type==="module-preview"?"Preview modul":"Detail kelas"}><button className="close icon-button" aria-label="Tutup" disabled={busy} onClick={()=>setModal(null)}><X size={20}/></button>{modal.type==="navigation"?<><h2>Semua menu</h2><p className="muted">TKC 25 Sinau - D4 Teknik Komputer C</p><div className="mobile-menu-grid">{[...navigation,["profile","Profil saya",Users] as const,...(admin?[["admin","Pengelolaan kelas",Settings] as const]:[])].map(([id,label,Icon])=><button key={id} className={page===id?"selected":""} aria-current={page===id?"page":undefined} onClick={()=>{go(id);setModal(null);}}><span><Icon size={19}/></span><b>{label}</b></button>)}</div><InstallApp/><button className="mobile-menu-logout" disabled={busy} onClick={logout}><LogOut size={17}/>{guest?"Keluar dari demo":"Keluar dari akun"}</button></>:modal.type==="search"?<GlobalSearch records={searchableRecords} semesters={data?.semesters||[]} admin={admin} members={data?.members||[]} onChoose={result=>{if(result.semesterId)setSemester(result.semesterId);if(result.page==="announcements"){setModal({type:"announcements"});return;}go(result.page);if(result.record?.kind==="modules"){setModal({type:"module-preview",record:result.record});return;}setModal(null);if(result.record&&["tasks","schedule","lecturers"].includes(result.page))setQuery(result.record.title);if(result.page==="admin"){const anchor=result.record?.kind==="courses"?"course-"+result.record.id:result.id.startsWith("member:")?"member-"+result.id.slice(7):"";if(anchor)requestAnimationFrame(()=>{const target=document.getElementById(anchor);target?.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});target?.focus({preventScroll:true});});}}}/>:modal.type==="module-preview"?<ModulePreview record={modal.record}/>:modal.type==="announcements"?<><h2>Pengumuman kelas</h2><p className="muted">{sem?.name}</p>{admin&&<button className="secondary" onClick={()=>setModal({type:"record",kind:"announcements"})}><Plus size={16}/>Tambah pengumuman</button>}{items("announcements").length?items("announcements").map((a:any)=><article className="announcement" key={a.id}><h3>{a.title}</h3><p className="prewrap">{a.description}</p>{actions(a)}</article>):<div className="empty compact"><Megaphone size={28}/><h3>Belum ada pengumuman.</h3><p>Informasi terbaru dari pengurus akan muncul di sini.</p></div>}</>:modal.type==="record"?recordForm(modal):modal.type==="delete"?<><h2>Hapus {modal.record.title}?</h2><p>Data ini akan dihapus dari semester yang dipilih.</p><div className="dialog-actions"><button className="secondary" onClick={()=>setModal(null)}>Batal</button><button disabled={busy} onClick={async()=>{if(await mutate({action:"delete",id:modal.record.id}))setModal(null);}}>Hapus</button></div></>:<><span className="badge">{course(modal.record.courseId)}</span><h2>{modal.record.title}</h2><p>{fmt(modal.record.due)}</p>{submissionSummary(modal.record)&&<p className="task-submission-detail"><b>Pengumpulan:</b> {submissionSummary(modal.record)}</p>}<p className="prewrap">{modal.record.description||"Belum ada keterangan tambahan."}</p>{safeUrl(modal.record.url)&&<a className="button" href={safeUrl(modal.record.url)} target="_blank" rel="noreferrer">Buka tautan tugas <ArrowUpRight size={17}/></a>}</>}</section></div>}</div>;
}





