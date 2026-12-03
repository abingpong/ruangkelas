"use client";
import {useState} from "react";
import {Search,ArrowUpRight,FileText,CalendarDays,BookOpen,ListTodo,Users,ExternalLink,LayoutDashboard,Settings,Megaphone} from "lucide-react";
type Item={id:string;kind:string;semester_id:string;title:string;[key:string]:any};
type Result={id:string;page:string;title:string;subtitle:string;semesterId?:string;record?:Item};
const pages=[{id:"profile",label:"Profil saya",keywords:"ganti password kata sandi akun nama nrp kelas"},{id:"dashboard",label:"Dashboard",keywords:"beranda ringkasan ruang kelas d4 teknik komputer c"},{id:"tasks",label:"Tugas",keywords:"deadline pengumpulan"},{id:"modules",label:"Modul pembelajaran",keywords:"pdf materi file unggah upload dokumen docx pptx xlsx zip"},{id:"schedule",label:"Jadwal kuliah",keywords:"hari ruangan praktikum"},{id:"lecturers",label:"Kontak dosen",keywords:"nomor telepon email"},{id:"cover",label:"Template Cover",keywords:"laporan individu kelompok pdf png jpg nama nrp kelas mata kuliah dosen asisten lab hari tanggal praktikum"},{id:"skem-monitor",label:"Monitoring SKEM",keywords:"pens nrp kredit ekstrakurikuler validasi kegiatan status"},{id:"announcements",label:"Pengumuman kelas",keywords:"informasi"}];
pages.push({id:"skem",label:"SKEM Template",keywords:"satuan kredit ekstrakurikuler formulir pengajuan bukti kegiatan tanda tangan ttd lampiran sertifikat pdf dosen wali"});
const names:Record<string,string>={courses:"Mata kuliah",tasks:"Tugas",modules:"Modul",schedule:"Jadwal",lecturers:"Dosen",announcements:"Pengumuman"};
const icons:Record<string,typeof Search>={profile:Settings,dashboard:LayoutDashboard,tasks:ListTodo,modules:BookOpen,schedule:CalendarDays,lecturers:Users,cover:FileText,skem:FileText,"skem-monitor":ExternalLink,admin:Settings,announcements:Megaphone};
const normalize=(text:string)=>text.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export default function GlobalSearch({records,semesters,admin,members,onChoose}:{records:Item[];semesters:{id:string;name:string}[];admin:boolean;members:{id:string;name:string;nrp:string}[];onChoose:(result:Result)=>void}){
  const [query,setQuery]=useState("");
  const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
  const match=(value:string)=>terms.every(term=>normalize(value).includes(term));
  const menus=[...pages,...(admin?[{id:"admin",label:"Pengelolaan kelas",keywords:"mahasiswa anggota semester pj arsip"}]:[])];
  const results:Result[]=menus.filter(p=>match(p.label+" "+p.keywords)).map(p=>({id:"page:"+p.id,page:p.id,title:p.label,subtitle:"Halaman"}));
  if(terms.length)for(const record of records){
    const course=records.find(c=>c.id===record.courseId)?.title||"";
    const lecturer=records.find(c=>c.id===record.lecturerId)?.title||"";
    const semester=semesters.find(s=>s.id===record.semester_id)?.name||"";
    const text=[record.title,record.description,record.day,record.room,record.start,record.end,record.due,record.phone,record.email,record.pjName,record.fileName,record.url,course,lecturer,semester].filter(Boolean).join(" ");
    if(match(text))results.push({id:record.id,page:record.kind==="courses"?(admin?"admin":"schedule"):record.kind,title:record.title,subtitle:[names[record.kind],course,semester].filter(Boolean).join(" · "),semesterId:record.semester_id,record});
  }
  if(admin&&terms.length)for(const member of members)if(match(member.name+" "+member.nrp))results.push({id:"member:"+member.id,page:"admin",title:member.name,subtitle:"Mahasiswa · NRP "+member.nrp});
  return <div className="global-search"><h2>Cari di TKC 25 Sinau</h2><p>Halaman, mata kuliah, tugas, modul, dosen, dan arsip semester.</p><div className="global-search-input"><Search size={19}/><input data-autofocus autoFocus aria-label="Cari di seluruh web" placeholder="Ketik nama mata kuliah, dosen, atau fitur…" value={query} onChange={e=>setQuery(e.target.value)}/><kbd className="search-kbd">ESC</kbd></div><div className="global-search-results">{results.slice(0,50).map(result=>{const Icon=icons[result.page]||BookOpen;return <button key={result.id} onClick={()=>onChoose(result)}><span className="global-result-icon"><Icon size={18}/></span><span><b>{result.title}</b><small>{result.subtitle}</small></span><ArrowUpRight size={16}/></button>;})}{!results.length&&<div className="compact-empty"><Search size={23}/><div><h3>Tidak ada hasil.</h3><p>Coba kata kunci yang lebih singkat.</p></div></div>}</div><small className="global-search-hint">{terms.length?results.length+" hasil" : "Pilih halaman atau ketik untuk mencari data kelas."}{results.length>50?" · 50 hasil pertama ditampilkan":""}</small></div>;
}
