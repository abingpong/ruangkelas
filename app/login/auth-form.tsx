"use client";
import {useEffect,useState,type FormEvent} from "react";
import {GraduationCap,Eye,EyeOff,ArrowRight,LockKeyhole,Moon,Sun,UserRound} from "lucide-react";
import {authDestination} from "../../lib/class-routes";
import {enterClass} from "../../lib/login-transition";
import {useClassTheme} from "../../hooks/use-class-theme";
import InstallApp from "../../components/install-app";
import {RECOVERY_ADMIN_NAME,RECOVERY_ADMIN_NRP} from "../../lib/password-recovery";

export default function AuthForm({next="/"}:{next?:string}){
  const [busy,setBusy]=useState(false),[show,setShow]=useState(false),[error,setError]=useState("");
  const [hydrated,setHydrated]=useState(false);
  const {theme,toggleTheme}=useClassTheme();
  const themeLabel=theme==="dark"?"Ganti ke mode terang":"Ganti ke mode gelap";
  useEffect(()=>setHydrated(true),[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");setBusy(true);
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    try{
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...fields,action:"login"})});
      const result=await response.json() as {error?:string;redirectTo?:string};
      if(!response.ok)throw Error(result.error||"Tidak dapat masuk.");
      if(result.redirectTo==="/change-password")window.location.assign(authDestination("/change-password",next));
      else enterClass(next);
    }catch(error){setError(error instanceof Error?error.message:"Tidak dapat masuk.");setBusy(false);}
  }
  async function enterAsGuest(){
    setError("");setBusy(true);
    try{
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"guest"})});
      const result=await response.json() as {error?:string};
      if(!response.ok)throw Error(result.error||"Tidak dapat masuk sebagai tamu.");
      enterClass(next);
    }catch(error){setError(error instanceof Error?error.message:"Tidak dapat masuk sebagai tamu.");setBusy(false);}
  }
  const themeButton=<button type="button" className="round-button theme-toggle" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>{theme==="dark"?<Sun size={19}/>:<Moon size={19}/>}</button>;
  return <main className="auth-page auth-simple auth-split">
    <div className="auth-card">
      <aside className="auth-hero">
        <div className="auth-hero-top"><span className="auth-hero-badge" aria-hidden="true"><GraduationCap size={24}/></span>{themeButton}</div>
        <div className="auth-hero-copy">
          <p className="auth-hero-eyebrow">TKC 25 Sinau</p>
          <h2>Selamat datang <em>kembali.</em></h2>
          <p className="auth-hero-text">Jadwal, tugas, dan materi kuliahmu tetap di tempat yang sama.</p>
          <p className="auth-hero-mobile-text">Masuk untuk melanjutkan</p>
        </div>
        <svg className="auth-hero-wave" viewBox="0 0 390 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C70 4 128 2 196 20s128 26 194 6v22H0Z"/></svg>
      </aside>
      <section className="auth-form-side"><div className="auth-form-wrap">
        <div className="auth-form-heading">
          <span className="auth-mobile-brand"><span className="brand-icon"><GraduationCap size={23}/></span><span>TKC 25 Sinau<small>D4 Teknik Komputer C</small></span></span>
          <h1>Masuk</h1><p>Gunakan NRP dan password akun kelasmu.</p>
        </div>
        {error&&<div className="auth-error" role="alert">{error}</div>}
        <form method="post" onSubmit={submit}><fieldset disabled={busy||!hydrated}>
          <label>NRP<span className="auth-input"><UserRound className="auth-input-icon" size={17} aria-hidden="true"/><input name="nrp" inputMode="numeric" pattern="[0-9]{5,20}" autoComplete="username" required maxLength={20} placeholder="Masukkan NRP" autoCapitalize="none" spellCheck={false}/></span></label>
          <label>Password<span className="auth-input password-field"><LockKeyhole className="auth-input-icon" size={17} aria-hidden="true"/><input name="password" type={show?"text":"password"} autoComplete="current-password" required maxLength={128} placeholder="Masukkan password"/>
          <button type="button" aria-label={show?"Sembunyikan password":"Tampilkan password"} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
          <details className="password-recovery-help"><summary>Lupa password?</summary><p>Hubungi <strong>{RECOVERY_ADMIN_NAME}</strong>, pengurus dengan NRP <strong>{RECOVERY_ADMIN_NRP}</strong>, secara langsung atau lewat chat pribadi yang sudah kamu kenal.</p><p>Sampaikan NRP kamu. Setelah memverifikasi pemilik akun, pengurus akan memberikan tautan untuk membuat password baru. Jangan kirim password kepada siapa pun.</p></details>
          <button className="auth-submit" disabled={busy}>{busy?"Memproses...":"Masuk"}<ArrowRight size={17}/></button>
        </fieldset></form>
        <div className="auth-guest"><span>atau</span><button type="button" className="secondary" disabled={busy||!hydrated} onClick={enterAsGuest}><UserRound size={17}/>Masuk sebagai tamu (demo)</button><small>Jelajahi semua fitur dengan data contoh. Perubahan hanya simulasi dan tidak disimpan.</small></div>
        <InstallApp/>
      </div></section>
    </div>
    <footer className="auth-split-footer"><span>Teknik Komputer - PENS</span><span className="auth-watermark">development by <a href="https://www.instagram.com/abilll.sp/" target="_blank" rel="noopener noreferrer">@abilll.sp</a></span></footer>
  </main>;
}
