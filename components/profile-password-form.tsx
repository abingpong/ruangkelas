"use client";
import {useState,type FormEvent} from "react";
import {Eye,EyeOff,LockKeyhole} from "lucide-react";
function PasswordField({name,label,current=false}:{name:string;label:string;current?:boolean}){
  const [shown,setShown]=useState(false);
  return <label>{label}<span className="profile-password-input"><input name={name} type={shown?"text":"password"} autoComplete={current?"current-password":"new-password"} required minLength={current?undefined:8} maxLength={128}/><button type="button" aria-label={(shown?"Sembunyikan ":"Tampilkan ")+label.toLowerCase()} aria-pressed={shown} onClick={()=>setShown(!shown)}>{shown?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>;
}
export default function ProfilePasswordForm({busy,onBusy}:{busy:boolean;onBusy:(busy:boolean)=>void}){
  const [error,setError]=useState(""),[success,setSuccess]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");setSuccess("");
    const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
    if(fields.password!==fields.confirm){setError("Konfirmasi password baru belum sama.");return;}
    onBusy(true);
    try{
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"update-password",currentPassword:fields.currentPassword,password:fields.password,confirm:fields.confirm})});
      const result=await response.json() as {error?:string;redirectTo?:string};
      if(response.status===401||result.redirectTo){window.location.assign(result.redirectTo||"/login");return;}
      if(!response.ok)throw Error(result.error||"Password gagal diubah.");
      form.reset();setSuccess("Password berhasil diubah. Sesi lain telah diakhiri; kamu tetap masuk di perangkat ini.");
    }catch(error){setError(error instanceof Error?error.message:"Password gagal diubah. Coba lagi.");}finally{onBusy(false);}
  }
  return <form className="panel padded profile-password-form" onSubmit={submit}><div className="profile-section-heading"><LockKeyhole size={18}/><h2>Ganti password</h2></div><p>Gunakan 8–128 karakter, berbeda dari NRP dan password saat ini.</p>{error&&<div className="auth-error" role="alert">{error}</div>}{success&&<div className="profile-password-success" role="status">{success}</div>}<fieldset className="module-form-fields" disabled={busy}><PasswordField name="currentPassword" label="Password saat ini" current/><PasswordField name="password" label="Password baru"/><PasswordField name="confirm" label="Ulangi password baru"/><button disabled={busy}>{busy?"Menyimpan…":"Simpan password baru"}</button></fieldset></form>;
}
