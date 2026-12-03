"use client";
import {useEffect,useState,type FormEvent} from "react";
import {Upload,FileText,Download,ArrowUpRight} from "lucide-react";
import SearchSelect,{type Choice} from "./search-select";
import {MAX_MODULE_SIZE,MODULE_ACCEPT,canPreview,fileSize} from "../lib/module-files";
import {drivePreviewUrl} from "../lib/module-preview";
type Module={id?:string;title?:string;description?:string;courseId?:string;storagePath?:string;url?:string;fileId?:string;fileName?:string;fileType?:string;fileSize?:number};
export function ModuleForm({record={},semesterId,semesterName,courses,admin,onSaved,onCancel,onBusy}:{record?:Module;semesterId:string;semesterName:string;courses:Choice[];admin:boolean;onSaved:()=>Promise<void>;onCancel:()=>void;onBusy:(busy:boolean)=>void}){
  const [selectedCourse,setSelectedCourse]=useState(record.courseId||(!admin?courses[0]?.value||"":""));
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[file,setFile]=useState<File|null>(null);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");
    if(file&&file.size>MAX_MODULE_SIZE){setError("Ukuran file maksimal 25 MB.");return;}
    if(!file&&!record.fileId&&!new FormData(event.currentTarget).get("url")){setError("Unggah file atau isi tautan materi.");return;}
    const form=new FormData(event.currentTarget);form.set("semesterId",semesterId);if(record.id)form.set("id",record.id);
    setBusy(true);onBusy(true);
    try{const response=await fetch("/api/modules",{method:"POST",body:form});const result=await response.json() as {error?:string;redirectTo?:string};if(result.redirectTo){window.location.assign(result.redirectTo);return;}if(!response.ok)throw Error(result.error||"Modul gagal disimpan.");await onSaved();}catch(e){setError(e instanceof Error?e.message:"Unggahan gagal. Coba lagi.");}finally{setBusy(false);onBusy(false);}
  }
  return <form onSubmit={submit}><h2>{record.id?"Edit":"Tambah"} modul</h2><p className="muted">{semesterName}</p>{error&&<div className="auth-error" role="alert">{error}</div>}<fieldset disabled={busy} className="module-form-fields"><label>Judul modul<input name="title" required maxLength={150} defaultValue={record.title}/></label><label>Mata kuliah<SearchSelect name="courseId" label="Mata kuliah" required value={selectedCourse} onChange={setSelectedCourse} options={[{value:"",label:"Pilih mata kuliah"},...courses]}/></label><p className="module-folder-hint"><FileText size={14}/><span>Ruang Kelas / {semesterName} / {courses.find(item=>item.value===selectedCourse)?.label||"Pilih mata kuliah"}</span></p><label className="file-upload-field"><Upload size={23}/><b>{file?.name||"Pilih file modul"}</b><span>PDF, gambar, Office, teks, atau ZIP · Maksimal 25 MB</span><input name="file" type="file" accept={MODULE_ACCEPT} onChange={e=>setFile(e.target.files?.[0]||null)}/></label>{record.fileName&&<p className="existing-file"><FileText size={15}/>File saat ini: {record.fileName}. {file?"File akan diganti.":"Tetap disimpan jika tidak diganti."}</p>}<label>Tautan tambahan (opsional)<input type="url" name="url" defaultValue={record.url} placeholder="https://"/></label><label>Keterangan<textarea name="description" rows={3} maxLength={10000} defaultValue={record.description}/></label></fieldset><div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={onCancel}>Batal</button><button disabled={busy||!semesterId}>{busy?"Mengunggah…":"Simpan modul"}</button></div></form>;
}
export function ModulePreview({record}:{record:Module}){
  const source=record.fileId?"/api/files/"+encodeURIComponent(record.fileId):"";
  const driveSource=!source?drivePreviewUrl(record.url):null;
  return <div className="module-preview">
    <div className="preview-heading"><div><h2>{record.title}</h2><p>{record.fileName}{record.fileSize?" · "+fileSize(record.fileSize):""}</p></div>{source&&<a className="secondary button" href={source+"?download"}><Download size={15}/>Unduh</a>}</div>
    {driveSource?<DrivePreview key={driveSource} source={driveSource} title={record.title||"Preview modul"}/>:source&&canPreview(record.fileType||"")?(record.fileType?.startsWith("image/")?<div className="module-image-preview"><img src={source} alt={record.fileName||record.title}/></div>:record.fileType?.startsWith("text/")?<TextPreview key={source} source={source}/>:<iframe src={source} title={record.title||"Preview modul"}/>):<div className="empty"><FileText size={30}/><h3>{source?"Preview format ini belum tersedia.":"Materi dari tautan eksternal."}</h3><p>{source?"Unduh dokumen untuk membukanya, atau unggah versi PDF agar dapat dipreview di web.":"Buka materi pada sumber aslinya."}</p></div>}
    {record.storagePath&&<p className="module-storage-path">{record.storagePath}</p>}
    <div className="preview-bottom">{source&&<a href={source} target="_blank" rel="noreferrer">Buka di tab baru <ArrowUpRight size={15}/></a>}{record.url&&/^https?:\/\//.test(record.url)&&<a className={driveSource?"secondary button":undefined} href={record.url} target="_blank" rel="noreferrer">{driveSource?"Buka di Google Drive":"Buka tautan materi"} <ArrowUpRight size={15}/></a>}</div>
    {driveSource&&<p className="drive-preview-help">Preview mengikuti izin akses file di Google Drive. Jika dokumen tidak tampil, buka di Google Drive untuk memeriksa akses.</p>}
    {record.description&&<p className="prewrap">{record.description}</p>}
  </div>;
}

function DrivePreview({source,title}:{source:string;title:string}){
  const [status,setStatus]=useState<"loading"|"loaded"|"error">("loading");
  return <div className="drive-preview-frame" aria-busy={status==="loading"}>
    {status==="loading"&&<p className="drive-preview-status" role="status">Memuat preview dokumen…</p>}
    {status==="error"?<div className="empty" role="alert"><FileText size={30}/><h3>Preview belum dapat dimuat.</h3><p>Coba buka dokumen melalui tombol Google Drive di bawah.</p></div>:<iframe src={source} title={title} allowFullScreen onLoad={()=>setStatus("loaded")} onError={()=>setStatus("error")}/>}
  </div>;
}

function TextPreview({source}:{source:string}){
  const [text,setText]=useState(""),[error,setError]=useState("");
  useEffect(()=>{const controller=new AbortController();fetch(source,{headers:{Range:"bytes=0-131071"},signal:controller.signal}).then(async response=>{if(!response.ok)throw Error("Teks belum dapat dibuka.");setText(await response.text());}).catch(error=>{if(error.name!=="AbortError")setError(error.message);});return()=>controller.abort();},[source]);
  return <div className="module-text-preview">{error?<p role="alert">{error}</p>:<><small>Pratinjau teks (maksimal 128 KB pertama). Unduh untuk isi lengkap.</small><pre>{text||"Membuka teks..."}</pre></>}</div>;
}
