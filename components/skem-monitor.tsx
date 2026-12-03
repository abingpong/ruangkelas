"use client";
import {useEffect,useState} from "react";
import {ArrowUpRight,RefreshCw} from "lucide-react";
import {SKEM_MONITOR_SOURCE} from "../lib/skem-monitor";
import SkemCreditGauge from "./skem-credit-gauge";
import SkemSubmissionActions from "./skem-submission-actions";
type Result={nrp:string;rows:string[][];total:number;updatedAt:string|null;credits:number|null};
export default function SkemMonitor({nrp,onOpenVerification}:{nrp:string;onOpenVerification?:()=>void}){
  const [data,setData]=useState<Result|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[page,setPage]=useState(1),[refresh,setRefresh]=useState(0);
  function reload(nextPage=page){setLoading(true);setError("");setData(null);setPage(nextPage);setRefresh(value=>value+1);}
  useEffect(()=>{
    const controller=new AbortController();
    (async()=>{try{
      const response=await fetch("/api/skem/monitor?page="+page,{signal:controller.signal});
      const result=await response.json() as Result&{error?:string};
      if(!response.ok)throw Error(result.error||"Monitoring SKEM belum dapat dimuat.");
      if(result.nrp!==nrp||!Array.isArray(result.rows))throw Error("Data laporan tidak sesuai dengan akun.");
      setData(result);
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Monitoring SKEM belum dapat dimuat.");}
    finally{if(!controller.signal.aborted)setLoading(false);}})();
    return()=>controller.abort();
  },[nrp,page,refresh]);
  return <section className="skem-monitor" aria-labelledby="monitor-title">
    <div className="page-heading"><div><h1 id="monitor-title">Monitoring SKEM</h1><p>Riwayat kegiatan dan validasi SKEM untuk NRP {nrp}.</p></div><div className="skem-verification-actions">{onOpenVerification&&<button type="button" className="secondary" onClick={onOpenVerification}>Status Verifikasi Dosen Wali</button>}<button className="secondary" disabled={loading} onClick={()=>reload()}><RefreshCw size={16}/>Muat ulang</button></div></div>
    <SkemSubmissionActions/>
    <p className="footnote">Sumber: <a href={SKEM_MONITOR_SOURCE} target="_blank" rel="noreferrer">Monitoring SKEM PENS <ArrowUpRight size={13}/></a>{data?.updatedAt&&<> · Data diperbarui {new Date(data.updatedAt).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} WIB</>}</p>
    {!loading&&!error&&data&&(typeof data.credits==="number"&&Number.isFinite(data.credits)&&data.credits>=0?<SkemCreditGauge credits={data.credits}/>:<p className="notice" role="status">Total kredit belum tersedia dari PENS. Muat ulang untuk mencoba lagi.</p>)}
    {loading?<p role="status" className="panel padded">Memuat data SKEM dari PENS…</p>:error?<div className="notice" role="alert"><p>{error}</p><a href={SKEM_MONITOR_SOURCE} target="_blank" rel="noreferrer">Buka laporan resmi PENS <ArrowUpRight size={14}/></a></div>:data?.rows.length?<>
      <p className="muted">{data.total} kegiatan tercatat.</p>
      <div className="panel skem-monitor-table" tabIndex={0} role="region" aria-label="Riwayat SKEM, geser untuk melihat seluruh kolom"><table><thead><tr>{["Tanggal","Kegiatan","Tingkat","Partisipasi","Validasi","Nilai kredit","Keterangan"].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead><tbody>{data.rows.map((row,index)=><tr key={index}>{row.map((value,column)=><td key={column}>{column===0&&/^\d{4}-\d{2}-\d{2}T/.test(value)?new Date(value+"+07:00").toLocaleString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"medium",timeStyle:"short"}):value||"—"}</td>)}</tr>)}</tbody></table></div>
      <div className="skem-monitor-pagination"><button className="secondary" disabled={page===1} onClick={()=>reload(page-1)}>Sebelumnya</button><span>Halaman {page} dari {Math.ceil(data.total/100)}</span><button className="secondary" disabled={page*100>=data.total} onClick={()=>reload(page+1)}>Berikutnya</button></div>
    </>:<div className="panel empty"><h2>Belum ada kegiatan SKEM</h2><p>Laporan PENS belum memuat kegiatan untuk NRP {nrp}.</p></div>}
  </section>;
}
