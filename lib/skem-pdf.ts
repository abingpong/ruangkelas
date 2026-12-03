import {PDFDocument,StandardFonts,rgb,degrees,type PDFFont,type PDFPage,type PDFImage} from "pdf-lib";
import {activityDates,formatSkemDate,clampPlacement,rotatedSize,EVIDENCE_AREA,SIGNATURE_AREA,type Area,type Placement,type SkemData,type EvidencePage} from "./skem-model.ts";

export type SkemSignature={bytes:Uint8Array;width:number;height:number;placement:Placement};
function wrap(text:string,font:PDFFont,size:number,width:number):string[] {
  const lines:string[]=[];let line="";
  for(const word of text.trim().replace(/\s+/g," ").split(" ")){
    if(font.widthOfTextAtSize(word,size)>width)return Array(1000).fill("");
    const next=line?line+" "+word:word;
    if(font.widthOfTextAtSize(next,size)>width){lines.push(line);line=word;}else line=next;
  }
  if(line)lines.push(line);return lines;
}
function writeBox(page:PDFPage,font:PDFFont,text:string,box:Area,label:string,size=10.5,center=false) {
  if(!text.trim())return;
  let lines:string[]=[];
  try{
    for(;size>=7;size-=.25){lines=wrap(text,font,size,box.width);if(lines.length*size*1.1<=box.height)break;}
  }catch{throw Error(`${label}: ada karakter yang tidak didukung template. Gunakan ejaan huruf Latin.`);}
  if(size<7)throw Error(`${label} terlalu panjang untuk kotak template. Singkat isian agar tetap terbaca.`);
  const height=lines.length*size*1.1,top=box.y+(box.height-height)/2;
  for(const [i,line] of lines.entries())page.drawText(line,{font,size,x:box.x+(center?(box.width-font.widthOfTextAtSize(line,size))/2:0),y:page.getHeight()-top-size*.9-i*size*1.1,color:rgb(0,0,0)});
}
function clearBox(page:PDFPage,box:Area){page.drawRectangle({x:box.x,y:page.getHeight()-box.y-box.height,width:box.width,height:box.height,color:rgb(1,1,1)});}
function drawPlacedImage(page:PDFPage,image:PDFImage,placement:Placement,area:Area) {
  const p=clampPlacement(placement,area),bounds=rotatedSize(image.width,image.height,p.rotation);
  const scale=Math.min(p.width/bounds.width,p.height/bounds.height),width=image.width*scale,height=image.height*scale;
  const bottom=page.getHeight()-p.y-p.height;
  const angle=p.rotation*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const minX=Math.min(0,width*cos,-height*sin,width*cos-height*sin),minY=Math.min(0,width*sin,height*cos,width*sin+height*cos);
  page.drawImage(image,{x:p.x-minX,y:bottom-minY,width,height,rotate:degrees(p.rotation)});
}
export async function createSkemPdf(template:Uint8Array,data:SkemData,signature:SkemSignature|null,evidence:EvidencePage[],date:string):Promise<Uint8Array> {
  const doc=await PDFDocument.load(template),font=await doc.embedFont(StandardFonts.Helvetica);
  if(doc.getPageCount()!==2)throw Error("Template SKEM harus berisi dua halaman.");
  // Copy the untouched attachment page before filling any form content.
  for(let i=1;i<evidence.length;i++){const [copy]=await doc.copyPages(doc,[1]);doc.addPage(copy);}
  const first=doc.getPage(0);
  const row=(text:string,top:number,label:string,height=16.3)=>writeBox(first,font,text,{x:186,y:top,width:351,height},label);
  row(data.studentName,241.3,"Nama mahasiswa");row(data.nrp,258.3,"NRP");
  row(data.program,275.5,"Program studi");row(data.department,292.7,"Departemen");
  row(data.activity,337.2,"Nama kegiatan");row(activityDates(data),354.4,"Tanggal kegiatan");
  row(data.location,371.6,"Lokasi/platform");row(data.organizer,388.6,"Penyelenggara");row(data.evidenceType,406,"Jenis lampiran",30.4);
  row(data.verifierName,465.1,"Nama verifikator");row(data.verifierRole,482.3,"Jabatan verifikator");
  clearBox(first,{x:195,y:679,width:215,height:91});
  writeBox(first,font,"Surabaya, "+formatSkemDate(date),{x:100,y:679,width:380,height:15},"Tanggal surat",10.5,true);
  writeBox(first,font,data.studentName,{x:55,y:742.7,width:470,height:14},"Nama mahasiswa di tanda tangan",10.5,true);
  writeBox(first,font,data.nrp,{x:100,y:756.2,width:380,height:14},"NRP di tanda tangan",10.5,true);
  if(signature){const image=await doc.embedPng(signature.bytes);drawPlacedImage(first,image,signature.placement,SIGNATURE_AREA);}
  clearBox(first,{x:443,y:144.8,width:113,height:20});
  writeBox(first,font,`1 dari ${doc.getPageCount()}`,{x:446,y:145.7,width:100,height:17},"Nomor halaman",11);
  for(const [index,item] of evidence.entries()){
    const page=doc.getPage(index+1);
    if(!item.blank){
      const image=item.mime==="image/png"?await doc.embedPng(item.bytes):await doc.embedJpg(item.bytes);
      drawPlacedImage(page,image,item.placement,EVIDENCE_AREA);
    }
    writeBox(page,font,`${index+2} dari ${doc.getPageCount()}`,{x:465,y:794,width:92,height:12},"Nomor lampiran",8.5,true);
  }
  doc.setTitle(`Pengajuan SKEM - ${data.nrp} - ${data.activity}`);doc.setCreator("TKC 25 Sinau - SKEM Template");doc.setAuthor(data.studentName);
  return doc.save();
}
