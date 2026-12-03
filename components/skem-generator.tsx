"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowDown,ArrowUp,ChevronLeft,ChevronRight,Download,FilePlus2,FileText,Plus,Trash2,Upload,X} from "lucide-react";
import SearchSelect from "./search-select";
import SkemSignatureEditor from "./skem-signature-editor";
import SkemPreview from "./skem-preview";
import SkemPlacementControls from "./skem-placement-controls";
import SkemSubmissionActions,{SkemDriveUploadLink} from "./skem-submission-actions";
import {newSkemData,newBlankEvidencePage,mergeEvidencePages,jakartaDate,formatSkemDate,validateSkemData,activityAgeNote,fitPlacement,EVIDENCE_AREA,SIGNATURE_AREA,SIGNATURE_DEFAULT_AREA,type SkemData,type Placement,type EvidencePage} from "../lib/skem-model";
import {readEvidence,signatureFromUrl,downloadSkem,skemPdfFilename} from "../lib/skem-browser";

type Props={me:{name:string;nrp:string};verifierName:string;active:boolean;onOpenVerification?:()=>void};
type SignatureState={url:string|null;saved:boolean};
type PreviewState={bytes:Uint8Array|null;error:string;model:SkemData;signature:SignatureState;placement:Placement;pageCount:number;date:string};
type DriveUploadResult={id:string;name:string;studentFolderName:string;driveUrl:string};
const evidenceTypes=["Sertifikat","Surat Keputusan","Surat Tugas","Surat Keterangan","Laporan Kegiatan","Lainnya"];
const errorText=(error:unknown,fallback:string)=>error instanceof Error?error.message:fallback;
const formTabs=[{id:"identity",label:"Identitas"},{id:"activity",label:"Informasi Kegiatan"},{id:"verifier",label:"Verifikator"},{id:"attachments",label:"TTD & Lampiran"}] as const;
type FormTab=typeof formTabs[number]["id"];

export default function SkemGenerator({me,verifierName,active,onOpenVerification}:Props){
  const [form,setForm]=useState(()=>newSkemData(me,verifierName)),[today,setToday]=useState(()=>jakartaDate());
  const [signature,setSignature]=useState<SignatureState>({url:null,saved:false}),[placement,setPlacement]=useState<Placement>(()=>({...SIGNATURE_DEFAULT_AREA,rotation:0}));
  const [evidence,setEvidence]=useState<EvidencePage[]>(()=>[newBlankEvidencePage()]),[selected,setSelected]=useState("form"),[otherType,setOtherType]=useState("");
  const previewPages=useMemo(()=>Array.from({length:evidence.length},()=>newBlankEvidencePage()),[evidence.length]);
  const [tab,setTab]=useState<FormTab>("identity");
  const [template,setTemplate]=useState<Uint8Array|null>(null),[templateAttempt,setTemplateAttempt]=useState(0),[templateError,setTemplateError]=useState("");
  const [preview,setPreview]=useState<PreviewState|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[driveUploading,setDriveUploading]=useState(false),[driveResult,setDriveResult]=useState<DriveUploadResult|null>(null),[confirmed,setConfirmed]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null),uploadController=useRef<AbortController|null>(null),previousSignature=useRef<string|null>(null);
  const downloadButton=useRef<HTMLButtonElement>(null),downloadDialog=useRef<HTMLDialogElement>(null);
  const model=useMemo(()=>({...form,studentName:me.name,nrp:me.nrp,evidenceType:form.evidenceType==="Lainnya"?otherType:form.evidenceType}),[form,me.name,me.nrp,otherType]);
  const signatureImage=useMemo(()=>signature.url?signatureFromUrl(signature.url):null,[signature.url]);
  const hasDraft=Boolean(evidence.some(page=>!page.blank)||evidence.length>1||otherType||signature.url&&!signature.saved||form.activity||form.startDate||form.endDate||form.location||form.organizer||form.program!=="D4 Teknik Komputer"||form.department!=="Departemen Teknik Informatika dan Komputer"||form.evidenceType!=="Sertifikat"||form.verifierName!==verifierName||form.verifierRole!=="Dosen Wali");
  const onSignatureChange=useCallback((url:string|null,saved:boolean)=>{
    setSignature(current=>current.url===url&&current.saved===saved?current:{url,saved});
    if(url!==previousSignature.current){if(url){const image=signatureFromUrl(url);setPlacement(fitPlacement(image.width,image.height,SIGNATURE_DEFAULT_AREA));}previousSignature.current=url;}
  },[]);
  useEffect(()=>{const timer=setInterval(()=>setToday(jakartaDate()),30000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{
    const controller=new AbortController();
    void (async()=>{try{const response=await fetch("/skem/formulir.pdf",{signal:controller.signal});if(!response.ok)throw Error("Template SKEM gagal dimuat.");const bytes=new Uint8Array(await response.arrayBuffer());if(!controller.signal.aborted){setTemplate(bytes);setTemplateError("");}}catch(e){if(!controller.signal.aborted)setTemplateError(errorText(e,"Template SKEM gagal dimuat."));}})();
    return()=>controller.abort();
  },[templateAttempt]);
  useEffect(()=>{
    if(!hasDraft)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[hasDraft]);
  useEffect(()=>()=>uploadController.current?.abort(),[]);
  useEffect(()=>{
    if(!template||!active)return;
    let disposed=false;
    const timer=setTimeout(()=>void (async()=>{
      try{
        const {createSkemPdf}=await import("../lib/skem-pdf");
        const bytes=await createSkemPdf(template,model,signatureImage?{...signatureImage,placement}:null,previewPages,today);
        if(!disposed)setPreview({bytes,error:"",model,signature,placement,pageCount:previewPages.length,date:today});
      }catch(e){if(!disposed)setPreview({bytes:null,error:errorText(e,"PDF belum dapat dibuat."),model,signature,placement,pageCount:previewPages.length,date:today});}
    })(),220);
    return()=>{disposed=true;clearTimeout(timer);};
  },[template,active,model,signature,signatureImage,placement,previewPages,today]);
  const matching=preview&&preview.model===model&&preview.signature===signature&&preview.placement===placement&&preview.pageCount===evidence.length&&preview.date===today;
  const previewBytes=matching?preview.bytes:null,previewError=matching?preview.error:"";
  const selectedIndex=evidence.findIndex(item=>item.id===selected),chosen=evidence[selectedIndex];
  const changeEvidencePlacement=(value:Placement)=>{if(chosen)setEvidence(current=>current.map(item=>item.id===chosen.id?{...item,placement:value}:item));};
  const pageNumber=chosen?selectedIndex+2:1;
  const tabIndex=formTabs.findIndex(item=>item.id===tab);
  function chooseTab(value:FormTab){setTab(value);if(value!=="attachments")setSelected("form");document.querySelector(".workspace main")?.scrollTo({top:0,left:0,behavior:"auto"});}
  function addPage(){const page=newBlankEvidencePage();setEvidence(current=>[...current,page]);setSelected(page.id);setTab("attachments");setError("");}
  const change=(key:keyof SkemData,value:string)=>{setForm(current=>({...current,[key]:value}));setError("");};
  async function upload(files:File[]){
    const controller=new AbortController();uploadController.current=controller;setUploading(true);setError("");
    try{const pages=await readEvidence(files,evidence.filter(page=>!page.blank),controller.signal);const combined=mergeEvidencePages(evidence,pages,selected);setEvidence(combined);if(pages[0])setSelected(pages[0].id);}
    catch(e){if(!controller.signal.aborted)setError(errorText(e,"Bukti belum dapat dibaca. Pilih ulang file."));}
    finally{setUploading(false);uploadController.current=null;}
  }
  function reorder(index:number,delta:number){setEvidence(current=>{const result=[...current];[result[index],result[index+delta]]=[result[index+delta],result[index]];return result;});}
  async function buildFinalPdf(){
    const date=jakartaDate(),invalid=validateSkemData(model,date);
    if(invalid){setError(invalid);return null;}
    if(!signatureImage||!signature.saved){setError("Pilih dan simpan PNG tanda tangan ke akun terlebih dahulu.");return null;}
    if(!evidence.some(page=>!page.blank)){setError("Tambahkan minimal satu bukti kegiatan.");return null;}
    if(!confirmed){setError("Periksa data dan centang pernyataan sebelum mengirim atau mengunduh PDF.");return null;}
    if(!template)return null;
    const {createSkemPdf}=await import("../lib/skem-pdf");
    const bytes=await createSkemPdf(template,model,{...signatureImage,placement},evidence,date);
    setToday(date);
    return bytes;
  }
  async function download(){
    setBusy(true);setError("");
    try{
      const bytes=await buildFinalPdf();
      if(!bytes)return;
      downloadSkem(bytes,me.nrp,model.activity);
      setDriveResult(null);
      downloadDialog.current?.showModal();
    }
    catch(e){setError(errorText(e,"PDF gagal dibuat. Coba lagi."));}
    finally{setBusy(false);}
  }
  async function sendToDrive(){
    setDriveUploading(true);setError("");setDriveResult(null);
    try{
      const bytes=await buildFinalPdf();
      if(!bytes)return;
      const filename=skemPdfFilename(me.nrp,model.activity);
      const body=new FormData();
      body.append("file",new File([new Uint8Array(bytes)],filename,{type:"application/pdf"}));
      const response=await fetch("/api/skem/upload",{method:"POST",body});
      const result=await response.json() as {ok?:boolean;file?:DriveUploadResult;error?:string};
      if(!response.ok||!result.file)throw Error(result.error||"PDF SKEM gagal dikirim ke folder Drive.");
      setDriveResult(result.file);
    }catch(e){setError(errorText(e,"PDF SKEM gagal dikirim ke folder Drive."));}
    finally{setDriveUploading(false);}
  }
  const ageNote=activityAgeNote(form.endDate||form.startDate,today);
  return <section className="skem-generator" aria-label="SKEM Template">
    <div className="page-heading"><div><h1>SKEM Template</h1><p>Isi kegiatan, tata bukti, lalu unduh formulir pengajuan.</p></div><a className="skem-guide-link" href="/skem/pedoman.pdf" target="_blank" rel="noreferrer"><FileText size={16}/>Pedoman SKEM</a></div>
    <SkemSubmissionActions/>
    <div className="skem-tabs" role="tablist" aria-label="Bagian pengisian SKEM" onKeyDown={event=>{
      const step=event.key==="ArrowRight"?1:event.key==="ArrowLeft"?-1:0;
      if(!step&&event.key!=="Home"&&event.key!=="End")return;
      event.preventDefault();const index=event.key==="Home"?0:event.key==="End"?formTabs.length-1:(tabIndex+step+formTabs.length)%formTabs.length;
      chooseTab(formTabs[index].id);document.getElementById("skem-tab-"+formTabs[index].id)?.focus();
    }}>{formTabs.map(item=><button key={item.id} type="button" role="tab" id={"skem-tab-"+item.id} aria-selected={tab===item.id} aria-controls={"skem-panel-"+item.id} tabIndex={tab===item.id?0:-1} onClick={()=>chooseTab(item.id)}>{item.label}</button>)}</div>
    <div className="skem-workspace">
      <div className="panel skem-form">
        {(error||previewError||templateError)&&<p className="auth-error" role="alert">{error||previewError||templateError}</p>}
        {templateError&&<button type="button" className="secondary" onClick={()=>setTemplateAttempt(value=>value+1)}>Muat ulang template</button>}
        <div className="skem-tab-panel" id="skem-panel-identity" role="tabpanel" aria-labelledby="skem-tab-identity" hidden={tab!=="identity"}>
        <section><h2>Identitas mahasiswa</h2><p className="skem-identity"><strong>{me.name}</strong><span>NRP {me.nrp}</span></p><p className="skem-note">Nama dan NRP mengikuti akun. Perbaiki nama melalui Profil saya bila diperlukan.</p>
          <label>Program studi<input value={form.program} maxLength={100} onChange={e=>change("program",e.target.value)}/></label>
          <label>Departemen<input value={form.department} maxLength={120} onChange={e=>change("department",e.target.value)}/></label>
        </section>
        </div>
        <div className="skem-tab-panel" id="skem-panel-activity" role="tabpanel" aria-labelledby="skem-tab-activity" hidden={tab!=="activity"}>
        <section><h2>Informasi kegiatan</h2>
          <label>Nama kegiatan<textarea value={form.activity} rows={2} maxLength={220} placeholder="Nama resmi kegiatan sesuai bukti" onChange={e=>change("activity",e.target.value)}/></label>
          <div className="form-grid"><label>Tanggal awal<input type="date" value={form.startDate} max={today} onChange={e=>change("startDate",e.target.value)}/></label><label>Tanggal akhir <small>Opsional untuk kegiatan satu hari</small><input type="date" value={form.endDate} min={form.startDate||undefined} max={today} onChange={e=>change("endDate",e.target.value)}/></label></div>
          {ageNote&&<p className="skem-warning">{ageNote}</p>}
          <label>Lokasi / platform<input value={form.location} maxLength={180} placeholder="Tempat kegiatan atau platform daring" onChange={e=>change("location",e.target.value)}/></label>
          <label>Penyelenggara<input value={form.organizer} maxLength={180} onChange={e=>change("organizer",e.target.value)}/></label>
          <label>Jenis lampiran bukti<SearchSelect label="Jenis lampiran bukti" value={form.evidenceType} onChange={value=>change("evidenceType",value)} options={evidenceTypes.map(value=>({value,label:value}))}/></label>
          {form.evidenceType==="Lainnya"&&<label>Nama jenis bukti<input value={otherType} maxLength={120} onChange={e=>setOtherType(e.target.value)}/></label>}
        </section>
        </div>
        <div className="skem-tab-panel" id="skem-panel-verifier" role="tabpanel" aria-labelledby="skem-tab-verifier" hidden={tab!=="verifier"}>
        <section><h2>Verifikator</h2>
          <label>Nama verifikator<input value={form.verifierName} maxLength={150} onChange={e=>change("verifierName",e.target.value)}/></label>
          <label>Jabatan<input value={form.verifierRole} maxLength={100} onChange={e=>change("verifierRole",e.target.value)}/></label>
          <p className="skem-note">Tanggal verifikasi, keputusan, dan TTD verifikator diisi oleh Dosen Wali setelah formulir diperiksa.</p>
        </section>
        </div>
        <div className="skem-tab-panel" id="skem-panel-attachments" role="tabpanel" aria-labelledby="skem-tab-attachments" hidden={tab!=="attachments"}>
        <SkemSignatureEditor onChange={onSignatureChange}/>
        <section className="skem-evidence"><div className="skem-section-heading"><h2>Bukti lampiran</h2><span>{evidence.length}/20 halaman</span></div>
          <p>PNG, JPG, atau PDF · maksimal 10 file, 10 MB per file, 40 MB total. Setiap gambar/halaman PDF mendapat satu halaman lampiran.</p>
          <p className="skem-note">Bukti hanya ada selama editor terbuka. Unduh PDF sebelum memuat ulang atau menutup tab.</p>
          <input ref={fileInput} type="file" className="sr-only" multiple accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf" aria-label="Pilih bukti kegiatan" disabled={uploading||busy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";if(files.length)void upload(files);}}/>
          <div className="skem-actions"><button type="button" className="secondary" disabled={uploading||busy} onClick={()=>fileInput.current?.click()}><Upload size={16}/>{uploading?"Membaca bukti…":"Unggah bukti"}</button><button type="button" className="secondary" disabled={uploading||busy||evidence.length>=20} onClick={addPage}><Plus size={15}/>Tambah halaman lampiran</button>{uploading&&<button type="button" className="secondary" onClick={()=>uploadController.current?.abort()}><X size={15}/>Batalkan</button>}</div>
          {evidence.length?<ol className="skem-evidence-list">{evidence.map((item,index)=><li key={item.id}>
            <button type="button" className={"skem-evidence-select "+(selected===item.id?"selected":"")} aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}><FilePlus2 size={17}/><span><strong>Lampiran {index+1}</strong><small>{item.blank?"Halaman kosong · pilih untuk diisi bukti":item.sourceName+" · halaman "+item.pageNumber}</small></span></button>
            <div className="skem-evidence-actions"><button type="button" className="icon-button" disabled={index===0||uploading} aria-label={"Naikkan lampiran "+(index+1)} onClick={()=>reorder(index,-1)}><ArrowUp size={15}/></button><button type="button" className="icon-button" disabled={index===evidence.length-1||uploading} aria-label={"Turunkan lampiran "+(index+1)} onClick={()=>reorder(index,1)}><ArrowDown size={15}/></button><button type="button" className="icon-button" disabled={uploading} aria-label={"Hapus lampiran "+(index+1)} onClick={()=>{setEvidence(current=>{const remaining=current.filter(page=>page.id!==item.id);return remaining.length?remaining:[newBlankEvidencePage()];});if(selected===item.id)setSelected("form");}}><Trash2 size={15}/></button></div>
          </li>)}</ol>:<div className="skem-evidence-empty"><FilePlus2 size={23}/><span>Tambahkan sertifikat atau bukti resmi kegiatanmu.</span></div>}
        </section>
        <section className="skem-export"><p>Tanggal surat: <strong>{formatSkemDate(today)}</strong> · WIB</p><label className="skem-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>Saya telah memeriksa kebenaran data dan bukti yang dilampirkan.</span></label>
          <div className="skem-export-actions">
            <button type="button" className="skem-download" disabled={busy||driveUploading||uploading||!template||Boolean(previewError)} onClick={()=>sendToDrive()}><Upload size={17}/>{driveUploading?"Mengirim ke Drive…":"Kirim ke Folder Drive SKEM"}</button>
            <button ref={downloadButton} type="button" className="secondary skem-download" disabled={busy||driveUploading||uploading||!template||Boolean(previewError)} onClick={()=>download()}><Download size={17}/>{busy?"Menyiapkan PDF…":"Unduh PDF SKEM"}</button>
          </div>
          {driveResult&&<div className="skem-drive-success" role="status"><p>Terkirim ke folder <strong>{driveResult.studentFolderName}</strong>: <span>{driveResult.name}</span></p><div className="skem-actions"><a className="button secondary" href={driveResult.driveUrl} target="_blank" rel="noreferrer">Lihat di Drive</a>{onOpenVerification&&<button type="button" className="secondary" onClick={onOpenVerification}>Buka Verifikasi SKEM</button>}</div></div>}
          <p className="skem-note">PDF yang dikirim otomatis masuk ke folder Drive mahasiswa untuk diperiksa Dosen Wali di skemtkc.</p>
        </section>
        </div>
        <div className="skem-step-actions"><button type="button" className="secondary" disabled={tabIndex===0} onClick={()=>chooseTab(formTabs[tabIndex-1].id)}><ChevronLeft size={15}/>Sebelumnya</button>{tabIndex<formTabs.length-1&&<button type="button" onClick={()=>chooseTab(formTabs[tabIndex+1].id)}>Berikutnya<ChevronRight size={15}/></button>}</div>
      </div>
      <aside className="skem-preview-area" aria-label="Pratinjau dan penataan dokumen">
        <div className="skem-preview-sticky">
          <div className="skem-preview-toolbar"><SearchSelect label="Halaman pratinjau SKEM" value={chosen?selected:"form"} onChange={setSelected} options={[{value:"form",label:"Halaman 1 · Formulir pengajuan"},...evidence.map((item,index)=>({value:item.id,label:`Halaman ${index+2} · Lampiran ${index+1}${item.blank?" (kosong)":" · "+item.sourceName}`}))]}/><div className="skem-page-navigation"><button type="button" className="icon-button" aria-label="Halaman SKEM sebelumnya" disabled={pageNumber===1} onClick={()=>setSelected(selectedIndex===0?"form":evidence[selectedIndex-1].id)}><ChevronLeft size={16}/></button><span>{pageNumber} / {evidence.length+1}</span><button type="button" className="icon-button" aria-label="Halaman SKEM berikutnya" disabled={pageNumber===evidence.length+1} onClick={()=>setSelected(evidence[pageNumber-1].id)}><ChevronRight size={16}/></button></div></div>
          {previewError?<p className="auth-error" role="alert">{previewError}</p>:<SkemPreview bytes={previewBytes} pageNumber={pageNumber} active={active} evidence={chosen&&!chosen.blank?chosen:null} onPlacementChange={changeEvidencePlacement}/>}
          {chosen?chosen.blank?<p className="skem-note">Halaman lampiran ini masih kosong. <button type="button" className="text-button" onClick={()=>chooseTab("attachments")}>Buka TTD & Lampiran</button> untuk mengunggah bukti ke halaman ini.</p>:<><p className="skem-note" id="skem-drag-help">Seret bukti di preview untuk memindahkan. Seret pegangan putar atau gunakan pengaturan rotasi di bawah.</p><SkemPlacementControls label={"Tata lampiran "+(selectedIndex+1)} placement={chosen.placement} width={chosen.width} height={chosen.height} area={EVIDENCE_AREA} rotate onChange={changeEvidencePlacement}/></>:signatureImage?<SkemPlacementControls label="Tata tanda tangan" placement={placement} width={signatureImage.width} height={signatureImage.height} area={SIGNATURE_AREA} resetArea={SIGNATURE_DEFAULT_AREA} onChange={setPlacement}/>:<p className="skem-note">Pilih PNG tanda tangan untuk mengatur posisinya pada formulir.</p>}
        </div>
      </aside>
    </div>
    {active&&<dialog ref={downloadDialog} className="dialog skem-download-dialog" aria-labelledby="skem-download-title" aria-describedby="skem-download-next" onClose={()=>downloadButton.current?.focus()}>
      <h2 id="skem-download-title">PDF SKEM siap diunggah</h2>
      <p id="skem-download-next">Kirim langsung ke folder Drive mahasiswa untuk ditinjau Dosen Wali di skemtkc, atau buka Drive secara manual.</p>
      {driveResult?<p className="skem-drive-success" role="status">Terkirim ke folder <strong>{driveResult.studentFolderName}</strong>.</p>:<div className="skem-submission-actions"><button type="button" disabled={driveUploading} onClick={()=>sendToDrive()}><Upload size={16}/>{driveUploading?"Mengirim ke Drive…":"Kirim Otomatis ke Drive"}</button><SkemDriveUploadLink/></div>}
      <form method="dialog" className="dialog-actions">{driveResult&&onOpenVerification&&<button type="button" onClick={()=>{downloadDialog.current?.close();onOpenVerification();}}>Buka Verifikasi SKEM</button>}<button type="submit" className="secondary">Tutup</button></form>
    </dialog>}
  </section>;
}
