export type Area = {x:number;y:number;width:number;height:number};
export type Placement = Area & {rotation:number};
export type SkemData = {
  studentName:string;nrp:string;program:string;department:string;
  activity:string;startDate:string;endDate:string;location:string;organizer:string;evidenceType:string;
  verifierName:string;verifierRole:string;
};
export type EvidencePage = {
  id:string;sourceId:string;sourceName:string;sourceSize:number;pageNumber:number;
  bytes:Uint8Array;mime:"image/png"|"image/jpeg";width:number;height:number;placement:Placement;
  blank?:boolean;
};
export const PAGE_SIZE = {width:595.4,height:841.8};
export const EVIDENCE_AREA:Area = {x:50,y:85,width:495,height:685};
export const SIGNATURE_AREA:Area = {x:165,y:698,width:250,height:42};
export const SIGNATURE_DEFAULT_AREA:Area = {x:220,y:700,width:140,height:38};
export const EVIDENCE_LIMITS = {files:10,pages:20,fileBytes:10*1024*1024,totalBytes:40*1024*1024};

export function validateEvidenceSelection(files:{name:string;size:number}[],existing:Pick<EvidencePage,"sourceId"|"sourceSize">[]):void {
  const sources=new Map(existing.filter(page=>page.sourceSize>0).map(page=>[page.sourceId,page.sourceSize]));
  if(files.length+sources.size>EVIDENCE_LIMITS.files)throw Error("Maksimal 10 file bukti per dokumen.");
  if(files.some(file=>file.size>EVIDENCE_LIMITS.fileBytes))throw Error("Setiap bukti maksimal 10 MB.");
  if(files.some(file=>file.size<1))throw Error("File bukti kosong. Pilih file yang berisi dokumen.");
  if(files.reduce((sum,file)=>sum+file.size,0)+Array.from(sources.values()).reduce((sum,size)=>sum+size,0)>EVIDENCE_LIMITS.totalBytes)throw Error("Total file bukti maksimal 40 MB.");
  if(files.some(file=>! /\.(png|jpe?g|pdf)$/i.test(file.name)))throw Error("Gunakan bukti PNG, JPG, atau PDF.");
}

export function newBlankEvidencePage():EvidencePage {
  return {id:crypto.randomUUID(),sourceId:"",sourceName:"Halaman kosong",sourceSize:0,pageNumber:1,bytes:new Uint8Array(),mime:"image/png",width:EVIDENCE_AREA.width,height:EVIDENCE_AREA.height,placement:{...EVIDENCE_AREA,rotation:0},blank:true};
}
export function mergeEvidencePages(existing:EvidencePage[],uploads:EvidencePage[],selectedId?:string):EvidencePage[] {
  const result=[...existing];
  for(const upload of uploads){
    const selected=result.findIndex(page=>page.id===selectedId&&page.blank);
    const slot=selected>=0?selected:result.findIndex(page=>page.blank);
    if(slot>=0)result[slot]=upload;else result.push(upload);
  }
  if(result.length>EVIDENCE_LIMITS.pages)throw Error("Maksimal 20 halaman lampiran. Hapus halaman kosong atau kurangi bukti.");
  return result;
}

export function newSkemData(me:{name:string;nrp:string},verifierName:string):SkemData {
  return {studentName:me.name,nrp:me.nrp,program:"D4 Teknik Komputer",department:"Departemen Teknik Informatika dan Komputer",activity:"",startDate:"",endDate:"",location:"",organizer:"",evidenceType:"Sertifikat",verifierName,verifierRole:"Dosen Wali"};
}
export function jakartaDate(now=new Date()):string {
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const value=(type:string)=>parts.find(p=>p.type===type)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}
export function validDate(value:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+"T12:00:00Z");
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function formatSkemDate(value:string):string {
  if(!validDate(value))throw Error("Tanggal tidak valid.");
  return new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(value+"T12:00:00Z"));
}
export function activityDates(data:SkemData):string {
  if(!data.startDate)return "";
  const start=formatSkemDate(data.startDate);
  return data.endDate&&data.endDate!==data.startDate?start+" - "+formatSkemDate(data.endDate):start;
}
export function validateSkemData(data:SkemData,today=jakartaDate()):string {
  const required:[keyof SkemData,string][]=[["studentName","Nama lengkap"],["nrp","NRP"],["program","Program studi"],["department","Departemen"],["activity","Nama kegiatan"],["startDate","Tanggal kegiatan"],["location","Lokasi/platform"],["organizer","Penyelenggara"],["evidenceType","Jenis lampiran"]];
  for(const [key,label] of required)if(!data[key].trim())return label+" wajib diisi.";
  if(!validDate(data.startDate)||(data.endDate&&!validDate(data.endDate)))return "Tanggal kegiatan tidak valid.";
  if(data.endDate&&data.endDate<data.startDate)return "Tanggal akhir tidak boleh sebelum tanggal awal.";
  if(data.startDate>today||data.endDate>today)return "Kegiatan belum selesai. Pilih tanggal kegiatan yang telah dilaksanakan.";
  return "";
}
export function activityAgeNote(date:string,today=jakartaDate()):string {
  if(!validDate(date))return "";
  if(date<"2026-06-02")return "Kegiatan sebelum 2 Juni 2026 termasuk ketentuan peralihan. Pastikan kegiatan berlangsung selama masa studi aktif dan konfirmasikan kepada Dosen Wali.";
  const cutoff=new Date(today+"T12:00:00Z");cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1);
  return date<cutoff.toISOString().slice(0,10)?"Kegiatan ini melewati batas umum pengajuan satu tahun. Konfirmasikan kelayakannya kepada Dosen Wali.":"";
}
export function fitPlacement(width:number,height:number,area:Area,rotation:Placement["rotation"]=0):Placement {
  if(![width,height,rotation].every(Number.isFinite)||width<=0||height<=0)throw Error("Ukuran gambar atau rotasi tidak valid.");
  const {width:w,height:h}=rotatedSize(width,height,rotation),scale=Math.min(area.width/w,area.height/h);
  return {x:area.x+(area.width-w*scale)/2,y:area.y+(area.height-h*scale)/2,width:w*scale,height:h*scale,rotation};
}
export function rotatedSize(width:number,height:number,rotation:number):{width:number;height:number} {
  const angle=rotation*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
  return {width:width*cos+height*sin,height:width*sin+height*cos};
}
export function rotatePlacement(p:Placement,width:number,height:number,area:Area,rotation:number):Placement {
  const bounds=rotatedSize(width,height,p.rotation),scale=p.width/bounds.width;
  const next=rotatedSize(width,height,rotation);
  return clampPlacement({x:p.x+(p.width-next.width*scale)/2,y:p.y+(p.height-next.height*scale)/2,width:next.width*scale,height:next.height*scale,rotation},area);
}
export function clampPlacement(placement:Placement,area:Area):Placement {
  if(![placement.x,placement.y,placement.width,placement.height,placement.rotation].every(Number.isFinite)||placement.width<=0||placement.height<=0)throw Error("Posisi atau ukuran tidak valid.");
  const factor=Math.min(1,area.width/placement.width,area.height/placement.height);
  const width=placement.width*factor,height=placement.height*factor;
  return {...placement,width,height,x:Math.min(Math.max(placement.x,area.x),area.x+area.width-width),y:Math.min(Math.max(placement.y,area.y),area.y+area.height-height)};
}
