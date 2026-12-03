import {monitorProgress,SKEM_CREDIT_TARGET} from "../lib/skem-monitor";

const format=(value:number)=>value.toLocaleString("id-ID",{maximumFractionDigits:2});
export default function SkemCreditGauge({credits}:{credits:number}){
  const {ratio,remaining,level}=monitorProgress(credits);
  const angle=Math.PI*(1-ratio),x=140+79*Math.cos(angle),y=124-79*Math.sin(angle);
  return <section className="panel skem-credit-summary" aria-labelledby="skem-credit-title">
    <div className="skem-credit-dial" role="meter" aria-label="Progres kredit SKEM" aria-valuemin={0} aria-valuemax={SKEM_CREDIT_TARGET} aria-valuenow={Math.min(credits,SKEM_CREDIT_TARGET)} aria-valuetext={`${format(credits)} dari target ${SKEM_CREDIT_TARGET} kredit. ${level}.`}>
      <svg viewBox="0 0 280 155" aria-hidden="true" focusable="false">
        <path className="skem-gauge-track" d="M 30 124 A 110 110 0 0 1 250 124" pathLength="100"/>
        <path className="skem-gauge-fill" d="M 30 124 A 110 110 0 0 1 250 124" pathLength="100" strokeDasharray={`${ratio*100} 100`}/>
        <line className="skem-gauge-needle" x1="140" y1="124" x2={x} y2={y}/>
        <circle className="skem-gauge-pivot" cx="140" cy="124" r="7"/>
        <text x="25" y="150">0</text><text x="140" y="39" textAnchor="middle">1,5</text><text x="255" y="150" textAnchor="end">3</text>
      </svg>
    </div>
    <div className="skem-credit-details"><h2 id="skem-credit-title">Level SKEM</h2><p className="skem-credit-value">{format(credits)} <span>/ {SKEM_CREDIT_TARGET} kredit</span></p><p className="skem-credit-level">{level}</p><p>{remaining>0?`Kurang ${format(remaining)} kredit untuk mencapai target.`:"Target 3 kredit telah tercapai."}</p><p className="footnote">Total kredit mengikuti laporan resmi PENS dan mencakup semua halaman riwayat.</p></div>
  </section>;
}
