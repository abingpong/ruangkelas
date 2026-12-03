"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {Download,Plus,Trash2,UserRound,Users} from "lucide-react";
import SearchSelect from "./search-select";
import {drawCover,exportCover,type CoverData,type CoverStudent} from "../lib/cover-renderer";
type RecordItem={id:string;title:string;[key:string]:any};
const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
const options=(items:string[])=>items.map(value=>({value,label:value}));
const jakartaDate=()=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Jakarta"}).format(new Date());
export default function CoverMaker({me,students,courses,lecturers,schedule,referenceLecturers=[]}:{me:{name:string;nrp:string;class_name:string};students:CoverStudent[];courses:RecordItem[];lecturers:RecordItem[];schedule:RecordItem[];referenceLecturers?:string[]}){
  const [mode,setMode]=useState<"individual"|"group">("individual"),[title,setTitle]=useState(""),[courseId,setCourseId]=useState(""),[lecturer,setLecturer]=useState(""),[assistant,setAssistant]=useState(""),[className,setClassName]=useState(me.class_name||"D4 Teknik Komputer C"),[date,setDate]=useState(jakartaDate),[day,setDay]=useState(()=>new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"Asia/Jakarta"}).format(new Date())),[individual,setIndividual]=useState(me.nrp),[members,setMembers]=useState([me.nrp,""]),[groupName,setGroupName]=useState("Kelompok 1"),[format,setFormat]=useState<"pdf"|"png"|"jpg">("pdf"),[image,setImage]=useState<HTMLImageElement|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const roster=useMemo(()=>{const list=new Map(students.map(s=>[s.nrp,s]));list.set(me.nrp,{name:me.name,nrp:me.nrp});return Array.from(list.values());},[students,me.name,me.nrp]);
  const model=useMemo<CoverData>(()=>({mode,title,className,course:courses.find(c=>c.id===courseId)?.title||"",lecturer,assistant,day,date,groupName,students:(mode==="individual"?[individual]:members).map(nrp=>roster.find(student=>student.nrp===nrp)||{name:"",nrp:""})}),[mode,title,className,courseId,courses,lecturer,assistant,day,date,groupName,individual,members,roster]);
  useEffect(()=>{let active=true;setImage(null);setReady(false);const img=new Image();img.onload=()=>{if(active)setImage(img);};img.onerror=()=>{if(active)setError("Template cover gagal dibuka. Muat ulang halaman.");};img.src="/cover-templates/"+(mode==="individual"?"individual":"group")+".png";return()=>{active=false;};},[mode]);
  useEffect(()=>{if(!image||!canvas.current)return;try{drawCover(canvas.current,image,model);setError("");setReady(true);}catch(e){setReady(false);setError(e instanceof Error?e.message:"Preview belum dapat dibuat.");}},[image,model]);
  function chooseCourse(id:string){setCourseId(id);const session=schedule.find(s=>s.courseId===id);const teacher=lecturers.find(l=>l.id===session?.lecturerId);setLecturer(teacher?.title||"");}
  async function download(){
    if(!title.trim()){setError("Isi judul laporan / tugas terlebih dahulu.");return;}
    if(!model.course.trim()){setError("Pilih mata kuliah terlebih dahulu.");return;}
    if(model.students.some(s=>!s.nrp)){setError("Pilih mahasiswa untuk setiap anggota yang tersedia.");return;}
    if(mode==="group"&&new Set(members).size!==members.length){setError("Setiap anggota kelompok harus berbeda.");return;}
    if(!canvas.current||!ready)return;
    setBusy(true);try{await exportCover(canvas.current,format,title);}catch(e){setError(e instanceof Error?e.message:"Ekspor gagal. Coba lagi.");}finally{setBusy(false);}
  }
  const studentChoices=roster.map(s=>({value:s.nrp,label:s.name+" · "+s.nrp}));
  return <>
    <div className="page-heading"><div><h1>Cover Template</h1></div></div>
    <div className="cover-workspace">
      <section className="panel cover-form"><div className="cover-mode" aria-label="Jenis cover"><button className={mode==="individual"?"selected":""} aria-pressed={mode==="individual"} onClick={()=>setMode("individual")}><UserRound size={16}/>Individu</button><button className={mode==="group"?"selected":""} aria-pressed={mode==="group"} onClick={()=>setMode("group")}><Users size={16}/>Kelompok</button></div>
        <label>Judul laporan / tugas<textarea rows={2} maxLength={180} value={title} placeholder="Contoh: Praktikum Routing Statis" onChange={e=>setTitle(e.target.value)}/></label>
        {mode==="individual"?<><label>Mahasiswa<SearchSelect label="Mahasiswa" value={individual} onChange={setIndividual} options={studentChoices}/></label><p className="cover-auto-note">NRP {model.students[0]?.nrp||"—"}</p></>:<><label>Nama kelompok<input value={groupName} onChange={e=>setGroupName(e.target.value)} maxLength={60}/></label><div className="cover-members"><div className="cover-members-heading"><b>Anggota kelompok</b><small>{members.length}/10</small></div>{members.map((nrp,index)=><div className="cover-member" key={index}><span>{index+1}</span><SearchSelect label={"Anggota "+(index+1)} placeholder="Cari nama atau NRP…" value={nrp} onChange={value=>setMembers(members.map((member,i)=>i===index?value:member))} options={studentChoices.filter(s=>s.value===nrp||!members.includes(s.value))}/><button className="icon-button" aria-label={"Hapus anggota "+(index+1)} disabled={members.length<=2} onClick={()=>setMembers(members.filter((_,i)=>i!==index))}><Trash2 size={14}/></button></div>)}<button className="secondary" disabled={members.length>=10} onClick={()=>setMembers([...members,""])}><Plus size={14}/>Tambah anggota</button></div></>}
        <label>Kelas<SearchSelect label="Kelas" value={className} onChange={setClassName} options={options(Array.from(new Set([me.class_name||"D4 Teknik Komputer C","D4 Teknik Komputer C"])))}/></label>
        <label>Mata kuliah<SearchSelect label="Mata kuliah" value={courseId} onChange={chooseCourse} options={courses.map(c=>({value:c.id,label:c.title}))}/></label>
        <label>Dosen<SearchSelect label="Dosen pengampu" value={lecturer} onChange={setLecturer} options={options(Array.from(new Set([...lecturers.map(l=>l.title),...referenceLecturers])))}/></label>
        <label>Asisten lab<input value={assistant} onChange={e=>setAssistant(e.target.value)} placeholder="Nama asisten / tanda — jika tidak ada" maxLength={120}/></label>
        <div className="form-grid"><label>Hari<SearchSelect label="Hari praktikum atau tugas" value={day} onChange={setDay} options={options(days)}/></label><label>Tanggal<input type="date" value={date} onChange={e=>{setDate(e.target.value);if(e.target.value)setDay(new Intl.DateTimeFormat("id-ID",{weekday:"long"}).format(new Date(e.target.value+"T12:00:00")));}}/></label></div>
        {error&&<div className="auth-error" role="alert">{error}</div>}
        <div className="cover-export"><label>Format ekspor<SearchSelect label="Format ekspor" value={format} onChange={value=>setFormat((value||"pdf") as typeof format)} options={[{value:"pdf",label:"PDF · A4"},{value:"png",label:"PNG · Gambar"},{value:"jpg",label:"JPG · Gambar"}]}/></label><button disabled={busy||!ready} onClick={download}><Download size={16}/>{busy?"Menyiapkan…":"Unduh cover"}</button></div>
      </section>
      <section className="cover-preview-area" aria-label="Pratinjau cover"><div className="cover-preview-caption"><span>Pratinjau {mode==="individual"?"individu":"kelompok"}</span><small>A4 · PDF / PNG / JPG</small></div><canvas ref={canvas} width={1414} height={2000} role="img" aria-label={"Pratinjau cover "+(title||"laporan")}/>{!image&&<p className="cover-preview-loading">Membuka template…</p>}</section>
    </div>
  </>;
}
