"use client";
import {useEffect,useState,type FormEvent} from "react";
import {GraduationCap,Eye,EyeOff} from "lucide-react";
import {RECOVERY_ADMIN_NAME,RECOVERY_ADMIN_NRP} from "../../lib/password-recovery";

export default function ResetPasswordForm(){
  const [token,setToken]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[show,setShow]=useState(false),[error,setError]=useState("");
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      const value=new URLSearchParams(window.location.hash.slice(1)).get("token")||"";
      if(/^[a-f0-9]{64}$/.test(value))setToken(value);
      if(window.location.hash)window.history.replaceState(window.history.state,"",window.location.pathname);
      setReady(true);
    },0);
    return()=>window.clearTimeout(timer);
  },[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");
    const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
    if(fields.password!==fields.confirm){setError("Konfirmasi password baru belum sama.");return;}
    setBusy(true);
    try{
      const response=await fetch("/api/auth/recovery",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"redeem",token,password:fields.password,confirm:fields.confirm})});
      const result=await response.json() as {error?:string};
      if(!response.ok)throw Error(result.error||"Password belum dapat direset.");
      form.reset();setToken("");setDone(true);
    }catch(error){setError(error instanceof Error?error.message:"Password belum dapat direset. Coba lagi sebentar.");}finally{setBusy(false);}
  }
  return <main className="auth-page auth-simple"><section className="auth-form-side"><div className="auth-form-wrap">
    <div className="auth-form-heading"><span className="auth-mobile-brand"><GraduationCap size={25}/><span>TKC 25 Sinau<small>D4 Teknik Komputer C</small></span></span>
      <h2>{done?"Password berhasil diganti.":"Buat password baru."}</h2><p>{done?"Semua sesi akunmu sudah diakhiri. Masuk kembali dengan password baru.":"Gunakan 8–128 karakter, berbeda dari NRP dan password sebelumnya."}</p></div>
    {!ready?<p role="status">Menyiapkan pemulihan akun…</p>:done?<button type="button" className="auth-submit" onClick={()=>window.location.assign("/login")}>Kembali masuk</button>:!token?<div className="auth-error" role="alert">Tautan reset tidak lengkap. Minta tautan baru kepada {RECOVERY_ADMIN_NAME} (NRP {RECOVERY_ADMIN_NRP}).</div>:<>
      {error&&<div className="auth-error" role="alert">{error}</div>}
      <form onSubmit={submit}><fieldset disabled={busy}><label>Password baru<div className="password-field"><input name="password" type={show?"text":"password"} autoComplete="new-password" required minLength={8} maxLength={128}/><button type="button" aria-label={show?"Sembunyikan password":"Tampilkan password"} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
        <label>Ulangi password baru<input name="confirm" type={show?"text":"password"} autoComplete="new-password" required minLength={8} maxLength={128}/></label>
        <button className="auth-submit" disabled={busy}>{busy?"Menyimpan…":"Simpan password baru"}</button></fieldset></form>
    </>}
    {ready&&!done&&<p className="auth-switch"><button type="button" className="auth-back" onClick={()=>window.location.assign("/login")}>Kembali ke halaman masuk</button></p>}
  </div></section></main>;
}
