"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowUpRight,CheckCircle2,Clock,FolderCheck,MessageCircle,PenLine,RefreshCw,XCircle} from "lucide-react";
import {isGuestDemo} from "../lib/guest-demo";
import {useSkemLinks} from "../lib/use-skem-links";

type SubmissionFile={
  id:string;name:string;modifiedTime:string|null;location:"student"|"verified";
  status:"verified"|"approved"|"rejected"|"processing"|"needs-review"|"pending";
  reason:string|null;approvedAt:string|null;driveUrl:string;
};
type SubmissionResult={
  configured:boolean;studentFolderName?:string;driveUrl?:string;verifiedDriveUrl?:string|null;files?:SubmissionFile[];error?:string;
};
const statusMeta:Record<SubmissionFile["status"],{label:string;tone:string}>={
  verified:{label:"Telah diverifikasi",tone:"success"},
  approved:{label:"Disetujui",tone:"success"},
  rejected:{label:"Ditolak",tone:"danger"},
  processing:{label:"Sedang diproses",tone:"warning"},
  "needs-review":{label:"Perlu pemeriksaan",tone:"warning"},
  pending:{label:"Menunggu review",tone:"neutral"},
};
function safeDriveUrl(raw?:string|null){
  if(!raw)return undefined;
  try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="drive.google.com"?u.href:undefined;}
  catch{return undefined;}
}
export function buildSkemWhatsappUrl(number:string,me:{name:string;nrp:string},pendingFiles:Pick<SubmissionFile,"name">[]){
  const names=pendingFiles.slice(0,5).map(file=>file.name).join(", ");
  const extra=pendingFiles.length>5?` (+${pendingFiles.length-5} lainnya)`:"";
  const message=`Halo, saya ${me.name} (NRP ${me.nrp}). Saya baru mengunggah berkas SKEM yang belum diverifikasi: ${names}${extra}. Mohon bantuannya untuk tindak lanjut verifikasi SKEM, terima kasih.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export default function SkemVerification({me,onStatusSynced,onOpenGenerator}:{me:{name:string;nrp:string};onStatusSynced?:()=>void;onOpenGenerator?:()=>void}){
  const [data,setData]=useState<SubmissionResult|null>(null),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0),[demoNote,setDemoNote]=useState(false);
  const {whatsapp}=useSkemLinks();
  const syncedCallback=useRef(onStatusSynced);
  useEffect(()=>{syncedCallback.current=onStatusSynced;},[onStatusSynced]);
  useEffect(()=>{
    const controller=new AbortController();
    (async()=>{
      try{
        const response=await fetch("/api/skem/submissions",{signal:controller.signal});
        const result=await response.json() as SubmissionResult;
        if(!controller.signal.aborted){setData(result);syncedCallback.current?.();}
      }catch(error){
        if(!controller.signal.aborted)setData({configured:true,error:error instanceof Error?error.message:"Status verifikasi SKEM belum dapat dimuat."});
      }finally{
        if(!controller.signal.aborted)setLoading(false);
      }
    })();
    return()=>controller.abort();
  },[me.nrp,refresh]);

  const files=data?.files||[];
  const pendingFiles=files.filter(file=>file.location==="student"&&(file.status==="pending"||file.status==="processing"||file.status==="needs-review"));
  const folderHref=safeDriveUrl(data?.driveUrl);
  const verifiedHref=safeDriveUrl(data?.verifiedDriveUrl);

  return <section className="skem-verification" aria-labelledby="skem-verification-title">
    <div className="page-heading">
      <div><h1 id="skem-verification-title">Verifikasi SKEM</h1><p>Pantau persetujuan Dosen Wali (skemtkc) dan perpindahan berkas ke folder Telah Diverifikasi untuk NRP {me.nrp}.</p></div>
      <div className="skem-verification-actions">
        {onOpenGenerator&&<button type="button" className="secondary" onClick={onOpenGenerator}><PenLine size={16}/>Buat / Kirim SKEM</button>}
        <button type="button" className="secondary" disabled={loading} onClick={()=>{setLoading(true);setRefresh(v=>v+1);}}><RefreshCw size={16}/>Muat ulang</button>
      </div>
    </div>

    {!loading&&pendingFiles.length>0&&<div className="panel skem-wa-banner" role="region" aria-label="Konfirmasi berkas SKEM baru">
      <div>
        <h2>Ada {pendingFiles.length} berkas SKEM baru yang belum diverifikasi</h2>
        <p>Jika berkas baru di folder mahasiswa perlu segera ditindaklanjuti, hubungi penanggung jawab melalui WhatsApp.</p>
      </div>
      {isGuestDemo()?<div><button type="button" className="button skem-wa-button" onClick={()=>setDemoNote(true)}><MessageCircle size={16} aria-hidden="true"/>Hubungi via WhatsApp</button>{demoNote&&<small className="skem-note" role="status">Simulasi: di akun kelas, tombol ini membuka chat WhatsApp penanggung jawab.</small>}</div>
      :whatsapp&&<a className="button skem-wa-button" href={buildSkemWhatsappUrl(whatsapp,me,pendingFiles)} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={16} aria-hidden="true"/>Hubungi via WhatsApp
      </a>}
    </div>}

    <section className="panel skem-status-panel" aria-label="Daftar berkas SKEM">
      <div className="skem-status-heading">
        <div><h2>Berkas SKEM di Google Drive</h2><p>{data?.studentFolderName?`Folder mahasiswa: ${data.studentFolderName}`:"Daftar PDF di folder mahasiswa dan folder Telah Diverifikasi."}</p></div>
        <div className="skem-status-links">
          {folderHref&&<a className="button secondary" href={folderHref} target="_blank" rel="noopener noreferrer">Folder Mahasiswa<ArrowUpRight size={14}/></a>}
          {verifiedHref&&<a className="button secondary" href={verifiedHref} target="_blank" rel="noopener noreferrer"><FolderCheck size={14}/>Telah Diverifikasi<ArrowUpRight size={14}/></a>}
        </div>
      </div>

      {loading?<p role="status" className="muted">Memeriksa berkas di skemtkc & Drive…</p>
        :!data?.configured?<p className="muted">Integrasi status otomatis skemtkc belum diaktifkan pengelola.</p>
        :data.error?<p className="auth-error" role="alert">{data.error}</p>
        :files.length?<ul className="skem-submission-list">{files.map(file=>{
          const meta=statusMeta[file.status];
          const href=safeDriveUrl(file.driveUrl);
          return <li key={file.id} className="skem-submission-item">
            <div className="skem-submission-main">
              {file.status==="verified"||file.status==="approved"?<CheckCircle2 size={17} aria-hidden="true"/>:file.status==="rejected"?<XCircle size={17} aria-hidden="true"/>:<Clock size={17} aria-hidden="true"/>}
              <div>
                {href?<a href={href} target="_blank" rel="noopener noreferrer">{file.name} <ArrowUpRight size={13}/></a>:<strong>{file.name}</strong>}
                <small>{file.location==="verified"?"Berada di folder Telah Diverifikasi":"Berada di folder mahasiswa"}{file.approvedAt?` · Disetujui ${new Date(file.approvedAt).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"})} WIB`:file.modifiedTime?` · Diubah ${new Date(file.modifiedTime).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"})} WIB`:""}</small>
                {file.status==="rejected"&&file.reason&&<p className="skem-reject-reason">Alasan penolakan: {file.reason}</p>}
              </div>
            </div>
            <span className={"badge "+meta.tone}>{meta.label}</span>
          </li>;
        })}</ul>
        :<div className="empty"><h3>Belum ada berkas SKEM</h3><p>Kirim PDF dari menu SKEM Template atau unggah ke folder Drive mahasiswa.</p></div>}
    </section>
  </section>;
}
