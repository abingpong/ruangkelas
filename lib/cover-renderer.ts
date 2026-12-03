export type CoverStudent={name:string;nrp:string};
export type CoverData={mode:"individual"|"group";title:string;className:string;course:string;lecturer:string;assistant:string;day:string;date:string;groupName:string;students:CoverStudent[]};
const COVER_FONT='"Times New Roman", Times, serif';
function wrapped(context:CanvasRenderingContext2D,text:string,width:number){
  const lines:string[]=[];
  // Keep explicit Enter presses, including blank lines, before fitting each line.
  const paragraphs=(text||"\u2014").replace(/\r\n?/g,"\n").split("\n");
  for(const paragraph of paragraphs){
    const content=paragraph.trim();
    if(!content){lines.push("");continue;}
    const words=content.split(/\s+/);let line="";
    for(const word of words){
      if(context.measureText((line?line+" ":"")+word).width<=width){line+=(line?" ":"")+word;continue;}
      if(line){lines.push(line);line="";}
      if(context.measureText(word).width<=width){line=word;continue;}
      for(const char of word){if(line&&context.measureText(line+char).width>width){lines.push(line);line="";}line+=char;}
    }
    if(line)lines.push(line);
  }
  return lines;
}
export function drawCover(canvas:HTMLCanvasElement,image:HTMLImageElement,data:CoverData){
  canvas.width=1414;canvas.height=2000;
  const context=canvas.getContext("2d");if(!context)throw Error("Browser tidak mendukung pembuatan cover.");
  context.drawImage(image,0,0,1414,2000);context.fillStyle="#000000";
  let titleLines:string[]=[],titleSize=50;
  for(;titleSize>=20;titleSize--){context.font=`700 ${titleSize}px ${COVER_FONT}`;titleLines=wrapped(context,data.title||"JUDUL LAPORAN / TUGAS",610);if(titleLines.length*titleSize*1.2<=125)break;}
  if(titleSize<20)throw Error("Judul terlalu panjang. Singkat judul laporan agar tetap terbaca.");
  context.textAlign="center";context.textBaseline="middle";
  const titleHeight=titleLines.length*titleSize*1.2;
  titleLines.forEach((line,index)=>context.fillText(line,704,423-titleHeight/2+titleSize*.6+index*titleSize*1.2));
  context.textAlign="left";context.textBaseline="top";context.fillStyle="#000000";
  const group=data.mode==="group",box={x:group?300:398,y:1310,w:group?805:610,h:group?415:365};
  const formatDate=data.date?new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric"}).format(new Date(data.date+"T12:00:00")):"—";
  const fields:[string,string][]=[...(group?[]:[["Nama",data.students[0]?.name||""],["NRP",data.students[0]?.nrp||""]] as [string,string][]),["Kelas",data.className],["Mata kuliah",data.course],["Dosen",data.lecturer],["Asisten lab",data.assistant],["Hari",data.day],["Tanggal",formatDate]];
  type TextBlock={kind:"heading"|"student"|"field";label?:string;lines:string[];nrp?:string};
  let size=42,labelWidth=0,lineHeight=0,minimumGap=0,sectionGap=0,contentHeight=0,nrpWidth=0,studentGap=0;
  let blocks:TextBlock[]=[];
  // Find the largest readable size using the actual width of each label and value.
  for(;size>=17;size--){
    context.font=`600 ${size}px ${COVER_FONT}`;
    labelWidth=Math.ceil(Math.max(...fields.map(([label])=>context.measureText(label).width)))+14;
    const valueWidth=box.w-labelWidth-18;
    blocks=[];
    if(group){
      context.font=`700 ${size}px ${COVER_FONT}`;
      blocks.push({kind:"heading",lines:wrapped(context,data.groupName||"Kelompok",box.w)});
      context.font=`400 ${size}px ${COVER_FONT}`;
      nrpWidth=Math.ceil(Math.max(context.measureText("NRP").width,...data.students.map(student=>context.measureText(student.nrp||"NRP").width)));
      studentGap=size*.9;
      const nameWidth=valueWidth-nrpWidth-studentGap;
      data.students.forEach((student,index)=>blocks.push({kind:"student",label:index===0?"Nama":"",lines:wrapped(context,student.name||"Nama anggota",nameWidth),nrp:student.nrp||"NRP"}));
    }
    context.font=`400 ${size}px ${COVER_FONT}`;
    fields.forEach(([label,value])=>blocks.push({kind:"field",label,lines:wrapped(context,value,valueWidth)}));
    lineHeight=size*1.18;
    minimumGap=size*.12;
    sectionGap=group?size*.2:0;
    contentHeight=blocks.reduce((height,block)=>height+block.lines.length*lineHeight,0);
    if(contentHeight+minimumGap*(blocks.length-1)+sectionGap<=box.h)break;
  }
  if(size<17)throw Error("Isian terlalu panjang untuk kotak cover. Singkat teks atau kurangi jumlah anggota.");
  // Spread remaining room between rows rather than leaving a large blank at the bottom.
  const gap=(box.h-contentHeight-sectionGap)/Math.max(1,blocks.length-1);
  let y=box.y;
  blocks.forEach((block,index)=>{
    if(block.kind==="field"||block.kind==="student"){
      context.font=`600 ${size}px ${COVER_FONT}`;
      context.fillText(block.label!,box.x,y);
      context.font=`400 ${size}px ${COVER_FONT}`;
      context.fillText(":",box.x+labelWidth,y);
      block.lines.forEach((line,lineIndex)=>context.fillText(line,box.x+labelWidth+18,y+lineIndex*lineHeight));
      if(block.kind==="student"){
        const nrpX=box.x+box.w-nrpWidth;
        context.fillText("/",nrpX-studentGap*.65,y);
        context.fillText(block.nrp!,nrpX,y);
      }
    }else{
      context.font=`${block.kind==="heading"?700:400} ${size}px ${COVER_FONT}`;
      block.lines.forEach((line,lineIndex)=>context.fillText(line,box.x,y+lineIndex*lineHeight));
    }
    y+=block.lines.length*lineHeight+gap;
    if(group&&block.kind==="student"&&blocks[index+1]?.kind==="field")y+=sectionGap;
  });
}
async function canvasBlob(canvas:HTMLCanvasElement,mime:string,quality?:number){return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("Ekspor gambar gagal.")),mime,quality));}
async function pdfFromCanvas(canvas:HTMLCanvasElement){
  const jpeg=new Uint8Array(await(await canvasBlob(canvas,"image/jpeg",.96)).arrayBuffer());
  const chunks:Uint8Array<ArrayBuffer>[]=[];let size=0;const positions=[0];
  const add=(value:string|Uint8Array<ArrayBuffer>)=>{const bytes=typeof value==="string"?new TextEncoder().encode(value):value;chunks.push(bytes);size+=bytes.length;};
  const object=(id:number,body:string)=>{positions[id]=size;add(`${id} 0 obj\n${body}\nendobj\n`);};
  add("%PDF-1.4\n");
  object(1,"<< /Type /Catalog /Pages 2 0 R >>");object(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.2756 841.8898] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
  positions[4]=size;add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);add(jpeg);add("\nendstream\nendobj\n");
  const stream="q\n595.2756 0 0 841.8898 0 0 cm\n/Im0 Do\nQ\n";object(5,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  const xref=size;add("xref\n0 6\n0000000000 65535 f \n");for(let id=1;id<=5;id++)add(String(positions[id]).padStart(10,"0")+" 00000 n \n");
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks,{type:"application/pdf"});
}
export async function exportCover(canvas:HTMLCanvasElement,format:"pdf"|"png"|"jpg",title:string){
  const blob=format==="pdf"?await pdfFromCanvas(canvas):await canvasBlob(canvas,format==="png"?"image/png":"image/jpeg",.96);
  const url=URL.createObjectURL(blob),anchor=document.createElement("a");
  anchor.href=url;anchor.download=(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,"_").trim().slice(0,90)||"Cover laporan")+"."+format;
  document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
