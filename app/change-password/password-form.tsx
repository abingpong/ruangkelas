"use client";
import {useEffect,useState,type FormEvent} from "react";
import {GraduationCap} from "lucide-react";
import {enterClass} from "../../lib/login-transition";
export default function PasswordForm({next="/"}:{next?:string}){
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  useEffect(()=>setHydrated(true),[]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");const fields=Object.fromEntries(new FormData(e.currentTarget));
    if(fields.password!==fields.confirm){setError("Konfirmasi password belum sama.");return;}
    setBusy(true);
    try{
      const r=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"change-password",password:fields.password})});
      const data:any=await r.json();if(!r.ok)throw Error(data.error);enterClass(next);
    }catch(e:any){setError(e.message);setBusy(false);}
  }
  return <main className="auth-page auth-simple"><section className="auth-form-side"><div className="auth-form-wrap"><div className="auth-form-heading"><span className="auth-mobile-brand"><GraduationCap size={25}/><span>TKC 25 Sinau<small>D4 Teknik Komputer C</small></span></span><h2>Buat password pribadimu.</h2><p>Ganti password sementara untuk melanjutkan ke dashboard.</p></div>{error&&<div className="auth-error" role="alert">{error}</div>}<form method="post" onSubmit={submit}><fieldset disabled={busy||!hydrated}><label>Password baru<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Minimal 8 karakter, berbeda dari NRP"/></label><label>Ulangi password baru<input name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></label><button className="auth-submit" disabled={busy}>{busy?"Menyimpan…":"Simpan & masuk kelas"}</button></fieldset></form></div></section></main>;
}
