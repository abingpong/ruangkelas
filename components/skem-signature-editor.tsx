"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {PenLine,Save,Trash2,Upload,RefreshCw} from "lucide-react";

type Props={onChange?:(url:string|null,saved:boolean)=>void};
const UPDATED="skem-signature-updated";
export default function SkemSignatureEditor({onChange}:Props){
  const [savedUrl,setSavedUrl]=useState<string|null>(null),[draft,setDraft]=useState<{url:string;blob:Blob}|null>(null);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const upload=useRef<HTMLInputElement>(null),mounted=useRef(true),request=useRef<AbortController|null>(null);
  const load=useCallback(async()=>{
    request.current?.abort();const controller=new AbortController();request.current=controller;
    try{
      const response=await fetch("/api/skem/signature",{cache:"no-store",signal:controller.signal});
      const body: {signature?:string|null;error?:string}=await response.json();
      if(!response.ok)throw Error(body.error||"Tanda tangan belum dapat dimuat.");
      if(!controller.signal.aborted&&mounted.current){setSavedUrl(body.signature||null);setError("");}
    }catch(e){if(!controller.signal.aborted&&mounted.current)setError(e instanceof Error?e.message:"Tanda tangan belum dapat dimuat.");}
    finally{if(!controller.signal.aborted&&mounted.current)setLoading(false);}
  },[]);
  // This initial fetch synchronizes the editor with the private account resource.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{mounted.current=true;void load();window.addEventListener(UPDATED,load);return()=>{mounted.current=false;request.current?.abort();window.removeEventListener(UPDATED,load);};},[load]);
  const preview=draft?.url||savedUrl;
  useEffect(()=>onChange?.(preview,Boolean(preview&&preview===savedUrl)),[onChange,preview,savedUrl]);
  async function select(file:File){
    setBusy(true);setError("");setNotice("");
    try{const {normalizeSignature}=await import("../lib/skem-browser");const normalized=await normalizeSignature(file);if(mounted.current){setDraft(normalized);setNotice("Pratinjau sementara. Simpan untuk menggunakannya dari akunmu.");}}
    catch(e){if(mounted.current)setError(e instanceof Error?e.message:"PNG belum dapat diproses. Pilih ulang file.");}
    finally{if(mounted.current)setBusy(false);}
  }
  async function persist(remove=false){
    if(!remove&&!draft)return;
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/skem/signature",{method:remove?"DELETE":"PUT",...(remove?{}:{headers:{"Content-Type":"image/png"},body:draft!.blob})});
      const body:{signature?:string|null;error?:string}=await response.json();
      if(!response.ok)throw Error(body.error||"Tanda tangan belum dapat disimpan.");
      if(mounted.current){setSavedUrl(body.signature||null);setDraft(null);setNotice(remove?"Tanda tangan akun dihapus.":"Tanda tangan tersimpan privat di akunmu.");}
      // Other editors may still be mounted after this Profile panel was closed.
      window.dispatchEvent(new Event(UPDATED));
    }catch(e){if(mounted.current)setError(e instanceof Error?e.message:"Perubahan tanda tangan gagal. Coba lagi.");}
    finally{if(mounted.current)setBusy(false);}
  }
  return <section className="skem-signature" aria-label="Tanda tangan mahasiswa">
    <h2><PenLine size={17}/>Tanda tangan mahasiswa</h2>
    <p>Unggah PNG berlatar transparan, maksimal 2 MB. TTD yang disimpan hanya dapat diakses dari akunmu.</p>
    {loading?<p role="status">Memuat tanda tangan akun…</p>:preview?<div className="skem-signature-image">
      {/* Private data URL; no image optimization request should copy this signature to a server. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview} alt="Pratinjau tanda tangan mahasiswa" width={240} height={90}/>
      <span>{draft?"Belum disimpan":"Tersimpan di akun"}</span>
    </div>:<div className="skem-signature-empty"><PenLine size={22}/><span>Belum ada tanda tangan.</span></div>}
    <input className="sr-only" ref={upload} type="file" accept="image/png,.png" aria-label="Pilih PNG tanda tangan" disabled={busy||loading} onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file)void select(file);}}/>
    <div className="skem-actions">
      <button type="button" className="secondary" disabled={busy||loading} onClick={()=>upload.current?.click()}><Upload size={15}/>{preview?"Ganti PNG":"Pilih PNG"}</button>
      {draft&&<><button type="button" disabled={busy} onClick={()=>persist()}><Save size={15}/>Simpan TTD ke akun</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setDraft(null);setNotice("");setError("");}}>Batal</button></>}
      {savedUrl&&!draft&&<button type="button" className="secondary" disabled={busy} onClick={()=>persist(true)}><Trash2 size={15}/>Hapus TTD akun</button>}
      {error&&!savedUrl&&!draft&&<button type="button" className="secondary" disabled={busy} onClick={()=>load()}><RefreshCw size={15}/>Coba lagi</button>}
    </div>
    {busy&&<p role="status">Memproses tanda tangan…</p>}
    {error&&<p className="auth-error" role="alert">{error}</p>}
    {notice&&<p className="skem-note" role="status">{notice}</p>}
  </section>;
}
