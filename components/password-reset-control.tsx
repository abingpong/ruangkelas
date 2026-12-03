"use client";
import {useEffect,useId,useState} from "react";
import {Copy,KeyRound} from "lucide-react";

export default function PasswordResetControl({nrp,name}:{nrp:string;name:string}){
  const id=useId();
  const [open,setOpen]=useState(false),[verified,setVerified]=useState(false),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[link,setLink]=useState<{resetUrl:string;expiresAt:number}|null>(null),[copied,setCopied]=useState(false);
  useEffect(()=>{
    if(!link)return;
    const timeout=setTimeout(()=>{setLink(null);setCopied(false);setError("Tautan sudah kedaluwarsa. Buat tautan baru jika masih diperlukan.");},Math.max(0,link.expiresAt-Date.now()));
    return()=>clearTimeout(timeout);
  },[link]);
  async function issue(){
    setBusy(true);setError("");setCopied(false);setLink(null);
    try{
      const response=await fetch("/api/auth/recovery",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"issue",nrp,verified})});
      const result=await response.json() as {error?:string;resetUrl:string;expiresAt:number};
      if(!response.ok)throw Error(result.error||"Tautan reset belum dapat dibuat.");
      setLink({resetUrl:result.resetUrl,expiresAt:result.expiresAt});
    }catch(error){setError(error instanceof Error?error.message:"Tautan reset belum dapat dibuat.");}finally{setBusy(false);}
  }
  async function copy(){
    if(!link)return;
    try{await navigator.clipboard.writeText(link.resetUrl);setCopied(true);setError("");}
    catch{setError("Tautan belum tersalin. Pilih dan salin teks tautan secara manual.");}
  }
  return <div className="password-reset-control">
    <button className="secondary" type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><KeyRound size={15}/>Reset password<span className="sr-only"> {name}</span></button>
    {open&&<section id={id} className="password-reset-details" aria-label={"Pemulihan akun "+name}>
      <p>Verifikasi pemilik akun melalui chat pribadi yang kamu kenal atau bertemu langsung.</p>
      <label className="password-reset-verified"><input type="checkbox" checked={verified} disabled={busy} onChange={event=>setVerified(event.target.checked)}/>Saya sudah memverifikasi pemilik akun {name}.</label>
      {error&&<p className="auth-error" role="alert">{error}</p>}
      {link?<div className="password-reset-result"><label>Tautan reset untuk {name}<input readOnly value={link.resetUrl} onFocus={event=>event.currentTarget.select()} autoComplete="off" spellCheck={false}/></label>
        <p>Berlaku sampai {new Date(link.expiresAt).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Jakarta"})} WIB, sekali pakai. Kirim secara pribadi kepada pemilik akun.</p>
        <div className="password-reset-actions"><button className="secondary" type="button" onClick={copy}><Copy size={15}/>{copied?"Tautan tersalin":"Salin tautan"}</button><button className="secondary" type="button" disabled={!verified||busy} onClick={issue}>{busy?"Membuat tautan…":"Buat tautan baru"}</button></div><span className="sr-only" role="status">{copied?"Tautan reset telah disalin.":""}</span><p>Tautan baru akan membatalkan tautan sebelumnya.</p>
      </div>:<button type="button" disabled={!verified||busy} onClick={issue}>{busy?"Membuat tautan…":"Buat tautan reset"}</button>}
    </section>}
  </div>;
}
