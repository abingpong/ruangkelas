import {imageDimensions} from "./skem-image";
import {validateSignaturePng,MAX_SIGNATURE_BYTES} from "./skem-signature";
import {validateEvidenceSelection,EVIDENCE_LIMITS,EVIDENCE_AREA,fitPlacement,type EvidencePage} from "./skem-model";

let pdfJsPromise:Promise<typeof import("pdfjs-dist")>|undefined;
export function getPdfJs(){
  return pdfJsPromise??=import("pdfjs-dist").then(pdf=>{pdf.GlobalWorkerOptions.workerSrc="/skem/pdfjs/pdf.worker.min.mjs";return pdf;}).catch(error=>{pdfJsPromise=undefined;throw error;});
}
export async function openLocalPdf(bytes:Uint8Array){
  const pdf=await getPdfJs();
  return pdf.getDocument({data:bytes.slice(),stopAtErrors:true,maxImageSize:16*1024*1024,cMapUrl:"/skem/pdfjs/cmaps/",cMapPacked:true,standardFontDataUrl:"/skem/pdfjs/standard_fonts/",wasmUrl:"/skem/pdfjs/wasm/",enableXfa:false}).promise;
}
function canvasBlob(canvas:HTMLCanvasElement,mime="image/png",quality?:number):Promise<Blob>{return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("Gambar belum dapat diproses. Pilih ulang file.")),mime,quality));}
function makeCanvas(width:number,height:number){const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d");if(!ctx)throw Error("Browser tidak mendukung pengolahan gambar.");return {canvas,ctx};}
export async function normalizeSignature(file:File):Promise<{url:string;blob:Blob;width:number;height:number}> {
  if(file.size>2*1024*1024)throw Error("File tanda tangan maksimal 2 MB. Perkecil PNG lalu pilih ulang.");
  const bytes=new Uint8Array(await file.arrayBuffer()),dimensions=imageDimensions(bytes);
  if(dimensions.mime!=="image/png")throw Error("Tanda tangan harus berupa PNG berlatar transparan.");
  const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:"image/png"}));
  try{
    const {canvas,ctx}=makeCanvas(bitmap.width,bitmap.height);
    try{
      ctx.drawImage(bitmap,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let left=canvas.width,top=canvas.height,right=-1,bottom=-1,transparent=false;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const alpha=pixels[(y*canvas.width+x)*4+3];if(alpha<255)transparent=true;if(alpha>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}
      if(right<left)throw Error("Tanda tangan kosong. Pilih PNG yang berisi tanda tangan.");
      if(!transparent)throw Error("Latar tanda tangan belum transparan. Gunakan PNG transparan, bukan foto berlatar putih.");
      const w=right-left+1,h=bottom-top+1;
      let scale=Math.min(1,1196/Math.max(w,h));
      for(let attempt=0;attempt<9;attempt++){
        const output=makeCanvas(Math.max(1,Math.round(w*scale))+4,Math.max(1,Math.round(h*scale))+4);
        try{
          // Retain a transparent margin even when the ink fills the trimmed bounds.
          output.ctx.drawImage(canvas,left,top,w,h,2,2,output.canvas.width-4,output.canvas.height-4);
          const blob=await canvasBlob(output.canvas);
          if(blob.size<=MAX_SIGNATURE_BYTES){
            await validateSignaturePng(new Uint8Array(await blob.arrayBuffer()));
            const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("PNG belum dapat dibaca."));reader.readAsDataURL(blob);});
            return {url,blob,width:output.canvas.width,height:output.canvas.height};
          }
        }finally{output.canvas.width=0;output.canvas.height=0;}
        scale*=.75;
      }
      throw Error("PNG masih melebihi 256 KB setelah diperkecil. Gunakan gambar tanda tangan yang lebih sederhana.");
    }finally{canvas.width=0;canvas.height=0;}
  }finally{bitmap.close();}
}
export function signatureFromUrl(url:string){
  const binary=atob(url.slice(url.indexOf(",")+1));const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
  return {bytes,...imageDimensions(bytes)};
}
export async function readEvidence(files:File[],existing:EvidencePage[],signal?:AbortSignal):Promise<EvidencePage[]> {
  validateEvidenceSelection(files,existing);const result:EvidencePage[]=[];
  for(const file of files){
    signal?.throwIfAborted();
    const bytes=new Uint8Array(await file.arrayBuffer()),sourceId=crypto.randomUUID();
    const base={sourceId,sourceName:file.name,sourceSize:file.size};
    const add=(data:Uint8Array,mime:EvidencePage["mime"],width:number,height:number,pageNumber:number)=>{
      if(existing.length+result.length>=EVIDENCE_LIMITS.pages)throw Error("Maksimal 20 halaman lampiran. Kurangi halaman PDF atau jumlah bukti.");
      result.push({...base,id:crypto.randomUUID(),bytes:data,mime,width,height,pageNumber,placement:fitPlacement(width,height,EVIDENCE_AREA)});
    };
    try{
      if(/\.pdf$/i.test(file.name)){
        if(new TextDecoder().decode(bytes.subarray(0,5))!=="%PDF-")throw Error("Isi file bukan PDF yang valid.");
        const pdf=await openLocalPdf(bytes);
        try{
          if(pdf.numPages+existing.length+result.length>EVIDENCE_LIMITS.pages)throw Error("Maksimal 20 halaman lampiran. Kurangi halaman PDF atau jumlah bukti.");
          for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
            signal?.throwIfAborted();const page=await pdf.getPage(pageNumber),natural=page.getViewport({scale:1});
            if(!Number.isFinite(natural.width)||!Number.isFinite(natural.height)||natural.width<=0||natural.height<=0)throw Error("Ukuran halaman PDF tidak valid.");
            const viewport=page.getViewport({scale:Math.min(2.5,2048/Math.max(natural.width,natural.height))});
            const {canvas}=makeCanvas(Math.max(1,Math.ceil(viewport.width)),Math.max(1,Math.ceil(viewport.height)));
            const render=page.render({canvas,viewport,background:"white"});
            const abort=()=>render.cancel();signal?.addEventListener("abort",abort,{once:true});
            try{await render.promise;signal?.throwIfAborted();const blob=await canvasBlob(canvas,"image/jpeg",.94);add(new Uint8Array(await blob.arrayBuffer()),"image/jpeg",canvas.width,canvas.height,pageNumber);}
            finally{signal?.removeEventListener("abort",abort);canvas.width=0;canvas.height=0;page.cleanup();}
          }
        }finally{await pdf.loadingTask.destroy();}
      }else{
        const dimensions=imageDimensions(bytes);
        if(/\.png$/i.test(file.name)!==(dimensions.mime==="image/png"))throw Error("Isi file gambar tidak sesuai ekstensi.");
        const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:dimensions.mime}));
        try{
          const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
          const {canvas,ctx}=makeCanvas(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)));
          try{ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await canvasBlob(canvas,"image/jpeg",.94);add(new Uint8Array(await blob.arrayBuffer()),"image/jpeg",canvas.width,canvas.height,1);}
          finally{canvas.width=0;canvas.height=0;}
        }finally{bitmap.close();}
      }
    }catch(error){
      signal?.throwIfAborted();
      if(error instanceof Error&&error.name==="PasswordException")throw Error(`${file.name}: PDF dilindungi password. Gunakan salinan tanpa password.`);
      throw Error(`${file.name}: ${error instanceof Error?error.message:"File rusak atau formatnya tidak didukung."}`);
    }
  }
  signal?.throwIfAborted();return result;
}
export function skemPdfFilename(nrp:string,activity:string){
  return (`SKEM - ${nrp} - ${activity}`).replace(/[<>:"/\\|?*\u0000-\u001f]/g,"_").slice(0,140)+".pdf";
}
export function downloadSkem(bytes:Uint8Array,nrp:string,activity:string){
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/pdf"})),anchor=document.createElement("a");
  anchor.href=url;anchor.download=skemPdfFilename(nrp,activity);
  document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
