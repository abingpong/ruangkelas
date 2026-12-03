// Guest demo mode: every /api call made by the class UI is answered in the browser from fictional data.
// Nothing here is real class data, and nothing a visitor does in the demo reaches the server
// (except logout, which must clear the guest cookie).
/* eslint-disable @typescript-eslint/no-explicit-any */

const HOUR=60*60*1000,DAY=24*HOUR;
const SEMESTER="demo-semester-ganjil",ARCHIVE="demo-semester-genap";
export const DEMO_NRP="0000000000";

type DemoStore={data:any;signature:string|null;telegram:boolean;notifications:any[];submissions:any[]};
let store:DemoStore|null=null;

function iso(offset:number){return new Date(Date.now()+offset).toISOString();}
function record(kind:string,id:string,payload:Record<string,any>,semester=SEMESTER):Record<string,any>{return {...payload,id,kind,semester_id:semester};}

function createStore():DemoStore{
  const students=Array.from({length:12},(_,i)=>({nrp:String(i+1).padStart(10,"0"),name:"Mahasiswa Demo "+String(i+1).padStart(2,"0")}));
  const pj=(n:number)=>({pjNrp:students[n].nrp,pjName:students[n].name});
  const courses=[
    record("courses","demo-c1",{title:"Algoritma dan Pemrograman",description:"Contoh mata kuliah",...pj(0)}),
    record("courses","demo-c2",{title:"Sistem Digital",description:"Contoh mata kuliah",...pj(1)}),
    record("courses","demo-c3",{title:"Jaringan Komputer",description:"Contoh mata kuliah",...pj(2)}),
    record("courses","demo-c4",{title:"Matematika Teknik",description:"Contoh mata kuliah",pjNrp:DEMO_NRP,pjName:"Pengunjung Demo"}),
    record("courses","demo-c5",{title:"Bahasa Inggris Teknik",description:"Contoh mata kuliah",...pj(3)}),
  ];
  const lecturers=[
    record("lecturers","demo-l1",{title:"Dr. Contoh Dosen Satu, S.T., M.T.",phone:"0800-0000-0001",email:"dosen.satu@contoh.ac.id",description:"Algoritma dan Pemrograman"}),
    record("lecturers","demo-l2",{title:"Contoh Dosen Dua, S.Kom., M.Kom.",phone:"0800-0000-0002",email:"dosen.dua@contoh.ac.id",description:"Sistem Digital"}),
    record("lecturers","demo-l3",{title:"Ir. Contoh Dosen Tiga, M.Sc.",email:"dosen.tiga@contoh.ac.id",description:"Jaringan Komputer"}),
    record("lecturers","demo-l4",{title:"Contoh Dosen Empat, S.Si., M.Si.",phone:"0800-0000-0004",description:"Matematika Teknik"}),
  ];
  const slot=(id:string,courseId:string,title:string,day:string,start:string,end:string,room:string,lecturerId:string)=>record("schedule",id,{title,courseId,day,start,end,room,lecturerId});
  const schedule=[
    slot("demo-s1","demo-c1","Algoritma dan Pemrograman","Senin","08:00","10:30","Lab Demo 1","demo-l1"),
    slot("demo-s2","demo-c2","Sistem Digital","Senin","13:00","15:30","Ruang Demo 201","demo-l2"),
    slot("demo-s3","demo-c3","Jaringan Komputer","Selasa","09:00","11:30","Lab Demo 2","demo-l3"),
    slot("demo-s4","demo-c4","Matematika Teknik","Rabu","07:30","09:10","Ruang Demo 105","demo-l4"),
    slot("demo-s5","demo-c1","Praktikum Algoritma","Kamis","10:00","12:30","Lab Demo 1","demo-l1"),
    slot("demo-s6","demo-c5","Bahasa Inggris Teknik","Jumat","08:00","09:40","Ruang Demo 302",""),
    slot("demo-s7","demo-c2","Praktikum Sistem Digital","Jumat","13:00","15:30","Lab Demo 3","demo-l2"),
  ];
  const task=(id:string,courseId:string,title:string,due:number|null,extra:Record<string,unknown>={})=>record("tasks",id,{title,courseId,due:due===null?"":iso(due),description:"Ini tugas contoh untuk simulasi. Data tidak berasal dari kelas.",...extra});
  const tasks=[
    task("demo-t1","demo-c1","Laporan Praktikum 3: Rekursi",3*HOUR,{submissionMethod:"online",submissionFormat:"softfile",url:"https://example.com/pengumpulan-demo"}),
    task("demo-t2","demo-c2","Rangkaian Flip-Flop di Simulator",DAY+2*HOUR,{submissionMethod:"pj",submissionFormat:"both"}),
    task("demo-t3","demo-c3","Konfigurasi VLAN Sederhana",4*DAY,{submissionMethod:"lecturer",submissionFormat:"hardfile"}),
    task("demo-t4","demo-c4","Latihan Soal Integral",6*DAY),
    task("demo-t5","demo-c5","Essay: My Dream Project",9*DAY,{submissionMethod:"online",submissionFormat:"softfile"}),
    task("demo-t6","demo-c1","Pre-test Modul 2",-2*DAY),
  ];
  const modules=[
    record("modules","demo-m1",{title:"Modul 1: Pengenalan Algoritma",courseId:"demo-c1",description:"Contoh modul berupa teks yang bisa dipreview langsung.",fileId:"demo-file-algoritma",fileName:"modul-1-algoritma.txt",fileType:"text/plain",fileSize:2048}),
    record("modules","demo-m2",{title:"Modul 2: Gerbang Logika",courseId:"demo-c2",description:"Contoh catatan ringkas gerbang logika.",fileId:"demo-file-logika",fileName:"gerbang-logika.txt",fileType:"text/plain",fileSize:1536}),
    record("modules","demo-m3",{title:"Referensi Model OSI",courseId:"demo-c3",description:"Contoh modul berupa tautan eksternal.",url:"https://example.com/referensi-osi"}),
    record("modules","demo-m4",{title:"Rumus Turunan dan Integral",courseId:"demo-c4",description:"Contoh lembar rumus.",fileId:"demo-file-rumus",fileName:"lembar-rumus.txt",fileType:"text/plain",fileSize:1024}),
  ];
  const announcements=[
    record("announcements","demo-a1",{title:"Selamat datang di mode demo TKC 25 Sinau",description:"Semua data di sini fiktif. Silakan coba tambah tugas, centang tugas selesai, buat cover, atau isi SKEM. Perubahan hanya tersimpan sementara di browser ini."}),
    record("announcements","demo-a2",{title:"Contoh: jadwal praktikum minggu depan berubah",description:"Pengumuman contoh untuk memperlihatkan tampilan informasi kelas."}),
  ];
  const archive=[
    record("courses","demo-old-c1",{title:"Pengantar Teknik Komputer",description:"Arsip contoh",pjNrp:students[4].nrp,pjName:students[4].name},ARCHIVE),
    record("tasks","demo-old-t1",{title:"Tugas Arsip Contoh",courseId:"demo-old-c1",due:iso(-90*DAY),description:"Contoh data semester lama."},ARCHIVE),
  ];
  const members=[{id:"demo-me",name:"Pengunjung Demo",nrp:DEMO_NRP,role:"admin"},...students.slice(0,8).map((s,i)=>({id:"demo-member-"+i,name:s.name,nrp:s.nrp,role:i===0?"admin":"student"}))];
  const now=Date.now();
  return {
    signature:null,telegram:false,
    notifications:[
      {id:"demo-n1",fileId:"demo-f2",fileName:"SKEM---"+DEMO_NRP+"---Lomba-Desain-Contoh.pdf",eventType:"verified",message:"Berkas SKEM contoh telah disetujui Dosen Wali.",reason:null,readAt:null,createdAt:now-3*HOUR},
      {id:"demo-n2",fileId:"demo-f3",fileName:"SKEM---"+DEMO_NRP+"---Seminar-Contoh.pdf",eventType:"rejected",message:"Berkas SKEM contoh ditolak.",reason:"Contoh alasan: lampiran sertifikat belum terbaca.",readAt:now-DAY,createdAt:now-2*DAY},
    ],
    submissions:[
      {id:"demo-f1",name:"SKEM---"+DEMO_NRP+"---Workshop-Contoh.pdf",modifiedTime:iso(-5*HOUR),location:"student",status:"pending",reason:null,approvedAt:null,driveUrl:""},
      {id:"demo-f2",name:"SKEM---"+DEMO_NRP+"---Lomba-Desain-Contoh.pdf",modifiedTime:iso(-4*DAY),location:"verified",status:"verified",reason:null,approvedAt:iso(-3*HOUR),driveUrl:""},
      {id:"demo-f3",name:"SKEM---"+DEMO_NRP+"---Seminar-Contoh.pdf",modifiedTime:iso(-6*DAY),location:"student",status:"rejected",reason:"Contoh alasan: lampiran sertifikat belum terbaca.",approvedAt:null,driveUrl:""},
    ],
    data:{
      guest:true,
      me:{id:"demo-me",name:"Pengunjung Demo",nrp:DEMO_NRP,class_name:"D4 Teknik Komputer C (Demo)",role:"admin"},
      semesters:[{id:SEMESTER,name:"Semester Demo · Ganjil",active:1},{id:ARCHIVE,name:"Semester Demo · Genap (arsip)",active:0}],
      records:[...announcements,...modules,...tasks,...schedule,...lecturers,...courses,...archive],
      completed:["demo-t4"],
      members,students,
      lecturerDirectory:{sourceUrl:"https://example.com",checkedAt:"",lecturers:lecturers.map(l=>({displayName:l.title}))},
    },
  };
}

const demoFiles:Record<string,string>={
  "demo-file-algoritma":"MODUL 1 - PENGENALAN ALGORITMA (CONTOH)\n\nAlgoritma adalah urutan langkah logis untuk menyelesaikan masalah.\n\nContoh: mencari nilai terbesar\n1. Ambil elemen pertama sebagai maksimum.\n2. Bandingkan dengan elemen berikutnya.\n3. Jika lebih besar, jadikan maksimum.\n4. Ulangi sampai elemen terakhir.\n\nint maks = a[0];\nfor (int i = 1; i < n; i++)\n    if (a[i] > maks) maks = a[i];\n\n(Teks ini adalah materi contoh untuk mode demo.)",
  "demo-file-logika":"GERBANG LOGIKA (CONTOH)\n\nAND  : 1 jika semua input 1\nOR   : 1 jika salah satu input 1\nNOT  : membalik input\nNAND : kebalikan AND\nXOR  : 1 jika input berbeda\n\n A B | AND OR XOR\n 0 0 |  0   0   0\n 0 1 |  0   1   1\n 1 0 |  0   1   1\n 1 1 |  1   1   0",
  "demo-file-rumus":"LEMBAR RUMUS (CONTOH)\n\nd/dx x^n = n x^(n-1)\nd/dx sin x = cos x\nd/dx e^x = e^x\n\n∫ x^n dx = x^(n+1)/(n+1) + C\n∫ cos x dx = sin x + C",
};

// Kept per browser tab so simulated changes survive a reload; cleared on logout.
const STORAGE_KEY="tkc_guest_demo";
function demoStore(){
  if(store)return store;
  try{const saved=sessionStorage.getItem(STORAGE_KEY);const parsed=saved?JSON.parse(saved) as DemoStore|null:null;if(parsed?.data)return store=parsed;}catch{}
  return store=createStore();
}
function saveDemo(){if(store)try{sessionStorage.setItem(STORAGE_KEY,JSON.stringify(store));}catch{}}

function payloadFor(body:any){
  if(typeof body==="string"){try{return JSON.parse(body);}catch{return {};}}
  return {};
}

function simulateClass(b:any){
  const s=demoStore(),d=s.data;
  const find=(id:string)=>d.records.find((r:any)=>r.id===id);
  if(b.action==="profile"){
    if(!String(b.name||"").trim())throw Error("Nama wajib diisi.");
    d.me={...d.me,name:String(b.name).trim().slice(0,100),class_name:String(b.className||"").slice(0,80)};
  }else if(b.action==="complete"){
    d.completed=b.done?[...new Set([...d.completed,String(b.taskId)])]:d.completed.filter((id:string)=>id!==b.taskId);
  }else if(b.action==="save"){
    const p={...b.payload};
    if(!String(p.title||"").trim())throw Error("Judul wajib diisi.");
    if(b.kind==="courses"&&p.pjNrp)p.pjName=d.students.find((x:any)=>x.nrp===p.pjNrp)?.name||(p.pjNrp===DEMO_NRP?d.me.name:"");
    if(b.id){const old=find(b.id);if(!old)throw Error("Data tidak ditemukan.");Object.keys(old).forEach(key=>{if(!["id","kind","semester_id"].includes(key))delete old[key];});Object.assign(old,p);}
    else d.records.unshift(record(b.kind,"demo-"+crypto.randomUUID(),p,b.semesterId));
  }else if(b.action==="delete"){
    d.records=d.records.filter((r:any)=>r.id!==b.id);d.completed=d.completed.filter((id:string)=>id!==b.id);
  }else if(b.action==="semester"){
    const name=String(b.name||"").trim();if(!name)throw Error("Nama semester wajib diisi.");
    const sid="demo-"+crypto.randomUUID();d.semesters.unshift({id:sid,name:name.slice(0,100),active:0});
    if(b.copyFrom){
      const ids=new Map<string,string>();
      const copies=d.records.filter((r:any)=>r.semester_id===b.copyFrom&&["courses","lecturers","schedule"].includes(r.kind));
      copies.forEach((r:any)=>ids.set(r.id,"demo-"+crypto.randomUUID()));
      d.records.push(...copies.map((r:any)=>({...r,id:ids.get(r.id),semester_id:sid,...(r.courseId?{courseId:ids.get(r.courseId)||""}:{}),...(r.lecturerId?{lecturerId:ids.get(r.lecturerId)||""}:{}),...(r.kind==="courses"?{pjNrp:"",pjName:""}:{})})));
    }
  }else if(b.action==="activate"){
    d.semesters=d.semesters.map((x:any)=>({...x,active:x.id===b.id?1:0}));
  }else throw Error("Aksi tidak dikenali.");
}

function simulateModule(form:FormData){
  const d=demoStore().data,id=String(form.get("id")||""),file=form.get("file");
  const payload:Record<string,unknown>={title:String(form.get("title")||"").trim(),courseId:String(form.get("courseId")||""),url:String(form.get("url")||""),description:String(form.get("description")||"")};
  if(!payload.title)throw Error("Judul modul wajib diisi.");
  if(file instanceof File&&file.size){payload.fileName=file.name;payload.fileSize=file.size;payload.fileType=file.type;}
  const old=id?d.records.find((r:any)=>r.id===id):null;
  if(old)Object.assign(old,payload);else d.records.unshift(record("modules","demo-"+crypto.randomUUID(),payload,String(form.get("semesterId")||SEMESTER)));
}

const monitorRows=[
  [iso(-40*DAY).slice(0,19),"Seminar Nasional Contoh","Nasional","Peserta","Tervalidasi","0.5","Data simulasi"],
  [iso(-25*DAY).slice(0,19),"Lomba Desain Contoh","Regional","Juara 2","Tervalidasi","1.5","Data simulasi"],
  [iso(-12*DAY).slice(0,19),"Kepanitiaan Workshop Contoh","Institusi","Panitia","Menunggu","1","Data simulasi"],
  [iso(-3*DAY).slice(0,19),"Pelatihan Contoh","Institusi","Peserta","Ditolak","0","Contoh: bukti kurang jelas"],
];

function blobToDataUrl(blob:Blob){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});}

async function route(path:string,url:URL,method:string,init:RequestInit|undefined,original:typeof fetch,input:RequestInfo|URL):Promise<Response>{
  const s=demoStore(),body=init?.body;
  const ok=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
  const fail=(error:string,status=400)=>ok({error},status);
  if(path==="/api/class"){
    if(method==="POST"){try{simulateClass(payloadFor(body));}catch(e){return fail(e instanceof Error?e.message:"Simulasi gagal.");}}
    return ok(structuredClone(s.data));
  }
  if(path==="/api/modules"&&method==="POST"){
    try{simulateModule(body as FormData);return ok({ok:true});}catch(e){return fail(e instanceof Error?e.message:"Simulasi gagal.");}
  }
  if(path.startsWith("/api/files/")){
    const id=decodeURIComponent(path.slice("/api/files/".length));
    return id in demoFiles?new Response(demoFiles[id],{headers:{"Content-Type":"text/plain; charset=utf-8"}}):fail("File tidak tersedia di mode demo.",404);
  }
  if(path==="/api/auth"){
    const b=payloadFor(body);
    if(b.action==="logout"){try{sessionStorage.removeItem(STORAGE_KEY);}catch{}store=null;}
    if(b.action==="logout"||b.action==="guest")return original(input,init);
    if(b.action==="update-password")return ok({ok:true});
    return fail("Fitur ini tidak tersedia di mode demo.",403);
  }
  if(path==="/api/auth/recovery")return ok({resetUrl:url.origin+"/reset-password#contoh-tautan-demo",expiresAt:Date.now()+15*60*1000});
  if(path==="/api/skem/notifications"){
    if(method==="POST"){const b=payloadFor(body);s.notifications=s.notifications.map(n=>!b.id||n.id===b.id?{...n,readAt:n.readAt||Date.now()}:n);return ok({ok:true});}
    return ok({notifications:s.notifications,unread:s.notifications.filter(n=>!n.readAt).length});
  }
  if(path==="/api/skem/monitor"){
    const credits=monitorRows.filter(r=>r[4]==="Tervalidasi").reduce((sum,r)=>sum+Number(r[5]),0);
    return ok({nrp:s.data.me.nrp,rows:monitorRows,total:monitorRows.length,updatedAt:new Date().toISOString(),credits});
  }
  if(path==="/api/skem/links")return ok({whatsapp:"",driveUploadUrl:""});
  if(path==="/api/skem/submissions")return ok({configured:true,studentFolderName:s.data.me.nrp+" - "+s.data.me.name+" (demo)",files:s.submissions});
  if(path==="/api/skem/upload"&&method==="POST"){
    const file=(body as FormData).get("file");const name=file instanceof File?file.name:"SKEM-demo.pdf";
    s.submissions=[{id:"demo-"+crypto.randomUUID(),name,modifiedTime:new Date().toISOString(),location:"student",status:"pending",reason:null,approvedAt:null,driveUrl:""},...s.submissions];
    return ok({ok:true,file:{id:"demo-upload",name,studentFolderName:s.data.me.nrp+" (demo, tidak benar-benar dikirim)",driveUrl:"https://drive.google.com/"}});
  }
  if(path==="/api/skem/signature"){
    if(method==="PUT"&&body instanceof Blob)s.signature=await blobToDataUrl(body);
    if(method==="DELETE")s.signature=null;
    return ok({signature:s.signature});
  }
  if(path==="/api/telegram"){
    if(method==="POST"){
      const b=payloadFor(body);
      if(b.action==="connect")s.telegram=true;
      else if(b.action==="disconnect")s.telegram=false;
      else if(b.action==="status")return ok({configured:true,connected:s.telegram,statusSent:s.telegram,message:s.telegram?"Simulasi: status terkirim ke Telegram (tidak ada pesan sungguhan).":"Telegram belum terhubung. Aktifkan pengingat terlebih dahulu."});
      return ok({ok:true});
    }
    return ok({configured:true,connected:s.telegram});
  }
  return fail("Fitur ini tidak tersedia di mode demo.",403);
}

let installed=false;
// True only in the browser after a guest session started the demo (class pages are client-rendered after load).
export function isGuestDemo(){return installed;}
export function installGuestDemo(){
  if(installed||typeof window==="undefined")return;
  installed=true;
  const original=window.fetch.bind(window);
  window.fetch=async(input,init)=>{
    const url=new URL(input instanceof Request?input.url:String(input),window.location.href);
    if(url.origin!==window.location.origin||!url.pathname.startsWith("/api/"))return original(input,init);
    const method=(init?.method||(input instanceof Request?input.method:"GET")).toUpperCase();
    await new Promise(resolve=>setTimeout(resolve,180+Math.random()*220));
    if(init?.signal?.aborted)throw new DOMException("Aborted","AbortError");
    const response=await route(url.pathname,url,method,init,original,input);
    if(method!=="GET")saveDemo();
    return response;
  };
}
