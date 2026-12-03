"use client";
import {useEffect,useRef,useState,type PointerEvent} from "react";
import {Maximize,RotateCw,ZoomIn,ZoomOut} from "lucide-react";
import type {PDFDocumentProxy,RenderTask} from "pdfjs-dist";
import {openLocalPdf} from "../lib/skem-browser";
import {clampPlacement,rotatePlacement,rotatedSize,EVIDENCE_AREA,PAGE_SIZE,type EvidencePage,type Placement} from "../lib/skem-model";
type Props={bytes:Uint8Array|null;pageNumber:number;active:boolean;evidence:EvidencePage|null;onPlacementChange:(placement:Placement)=>void};
export default function SkemPreview({bytes,pageNumber,active,evidence,onPlacementChange}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),viewportElement=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null);
  const drag=useRef<{id:string;pointerId:number;x:number;y:number;placement:Placement;mode:"move"|"rotate";centerX:number;centerY:number;angle:number;scale:number}|null>(null);
  const image=useRef<HTMLImageElement>(null);
  const imageBytes=evidence?.bytes,imageMime=evidence?.mime;
  const [rendered,setRendered]=useState<{bytes:Uint8Array;page:number;zoom:number}|null>(null),[error,setError]=useState("");
  const [zoom,setZoom]=useState(100),[frame,setFrame]=useState({width:0,height:0});
  useEffect(()=>{
    const element=viewportElement.current;if(!element)return;
    // Fit within fractional bounds; reserve both scrollbar axes so zoom cannot resize its own frame.
    const observer=new ResizeObserver(([entry])=>{
      const scrollbarSize=element.offsetWidth-element.clientWidth;
      const width=Math.floor(entry.contentRect.width),height=Math.floor(entry.borderBoxSize[0]?.blockSize??element.getBoundingClientRect().height)-scrollbarSize;
      if(width&&height)setFrame(current=>current.width===width&&current.height===height?current:{width,height});
    });
    observer.observe(element);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!bytes||!active)return;
    let disposed=false,document:PDFDocumentProxy|null=null,render:RenderTask|null=null;
    void (async()=>{
      try{
        document=await openLocalPdf(bytes);
        if(disposed)return;
        const page=await document.getPage(Math.min(pageNumber,document.numPages));
        if(disposed||!canvas.current)return;
        const viewport=page.getViewport({scale:1.7*Math.max(1,zoom/100)});canvas.current.width=Math.ceil(viewport.width);canvas.current.height=Math.ceil(viewport.height);
        render=page.render({canvas:canvas.current,viewport,background:"white"});await render.promise;
        if(!disposed){setRendered({bytes,page:pageNumber,zoom});setError("");}
      }catch(e){if(!disposed)setError(e instanceof Error?e.message:"Pratinjau PDF gagal dimuat.");}
      finally{await document?.loadingTask.destroy();}
    })();
    return()=>{disposed=true;render?.cancel();};
  },[bytes,pageNumber,active,zoom]);
  const ready=bytes&&rendered?.bytes===bytes&&rendered.page===pageNumber&&rendered.zoom===zoom;
  useEffect(()=>{
    if(!ready||!imageBytes||!imageMime||!image.current)return;
    const url=URL.createObjectURL(new Blob([new Uint8Array(imageBytes)],{type:imageMime}));
    image.current.src=url;return()=>URL.revokeObjectURL(url);
  },[imageBytes,imageMime,ready]);
  const paperWidth=Math.max(1,Math.floor(Math.min(frame.width-32,(frame.height-32)*595.4/841.8)*zoom/100));
  const p=evidence?.placement,bounds=evidence&&p?rotatedSize(evidence.width,evidence.height,p.rotation):null;
  const imageScale=p&&bounds?Math.min(p.width/bounds.width,p.height/bounds.height):0;
  function startDrag(event:PointerEvent<HTMLButtonElement>,mode:"move"|"rotate"){
    if(!evidence||!paper.current||!ready||event.button!==0)return;
    event.preventDefault();const rect=paper.current.getBoundingClientRect(),scale=rect.width/PAGE_SIZE.width;
    const centerX=rect.left+(evidence.placement.x+evidence.placement.width/2)*scale,centerY=rect.top+(evidence.placement.y+evidence.placement.height/2)*scale;
    drag.current={id:evidence.id,pointerId:event.pointerId,x:event.clientX,y:event.clientY,placement:evidence.placement,mode,centerX,centerY,angle:Math.atan2(event.clientY-centerY,event.clientX-centerX),scale};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event:PointerEvent<HTMLButtonElement>){
    const start=drag.current;if(!start||!evidence||start.id!==evidence.id||start.pointerId!==event.pointerId)return;
    if(start.mode==="move")onPlacementChange(clampPlacement({...start.placement,x:start.placement.x+(event.clientX-start.x)/start.scale,y:start.placement.y+(event.clientY-start.y)/start.scale},EVIDENCE_AREA));
    else{
      const delta=(Math.atan2(event.clientY-start.centerY,event.clientX-start.centerX)-start.angle)*180/Math.PI;
      const rotation=((Math.round(start.placement.rotation-delta)%360)+360)%360;
      onPlacementChange(rotatePlacement(start.placement,evidence.width,evidence.height,EVIDENCE_AREA,rotation));
    }
  }
  function endDrag(){drag.current=null;}
  return <section className="skem-preview-document" aria-label="Pembesaran pratinjau SKEM">
    <div className="skem-zoom-controls">
      <button type="button" className="secondary" aria-label="Zoom out pratinjau SKEM" disabled={zoom<=50} onClick={()=>setZoom(value=>Math.max(50,value-25))}><ZoomOut size={17}/></button>
      <output aria-live="polite" aria-label="Zoom pratinjau">{zoom}%</output>
      <button type="button" className="secondary" aria-label="Zoom in pratinjau SKEM" disabled={zoom>=200} onClick={()=>setZoom(value=>Math.min(200,value+25))}><ZoomIn size={17}/></button>
      <button type="button" className="secondary skem-fit-page" onClick={()=>{setZoom(100);viewportElement.current?.scrollTo({top:0,left:0});}}><Maximize size={15}/>Pas halaman</button>
    </div>
    <div ref={viewportElement} className="skem-preview-viewport" tabIndex={0} aria-label="Area pratinjau PDF, gulir untuk melihat bagian yang diperbesar">
      <div className="skem-preview-stage" style={{width:Math.max(frame.width,paperWidth+32),minHeight:frame.height}}>
        <div ref={paper} className="skem-paper" aria-busy={!ready} style={{width:paperWidth,height:paperWidth*841.8/595.4}}>
          <canvas ref={canvas} role="img" aria-label={"Pratinjau PDF SKEM halaman "+pageNumber} style={{visibility:ready?"visible":"hidden"}}/>
          {ready&&evidence&&p&&<div className="skem-evidence-overlay" style={{left:`${p.x/PAGE_SIZE.width*100}%`,top:`${p.y/PAGE_SIZE.height*100}%`,width:`${p.width/PAGE_SIZE.width*100}%`,height:`${p.height/PAGE_SIZE.height*100}%`}}>
            {/* The preview uses the same image bounds and counterclockwise rotation as the PDF. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={image} alt="" draggable={false} style={{width:`${evidence.width*imageScale/p.width*100}%`,height:`${evidence.height*imageScale/p.height*100}%`,transform:`translate(-50%,-50%) rotate(${-p.rotation}deg)`}}/>
            <button type="button" className="skem-drag-target" aria-label="Geser bukti di preview" aria-describedby="skem-drag-help" onPointerDown={event=>startDrag(event,"move")} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onKeyDown={event=>{
              const step=event.shiftKey?10:1,dx=event.key==="ArrowLeft"?-step:event.key==="ArrowRight"?step:0,dy=event.key==="ArrowUp"?-step:event.key==="ArrowDown"?step:0;
              if(!dx&&!dy)return;event.preventDefault();onPlacementChange(clampPlacement({...p,x:p.x+dx,y:p.y+dy},EVIDENCE_AREA));
            }}/>
            <button type="button" className="skem-rotate-handle" aria-label="Putar bukti di preview" title="Seret untuk memutar; klik untuk putar 90°" onPointerDown={event=>startDrag(event,"rotate")} onPointerMove={moveDrag} onPointerUp={event=>{const start=drag.current;if(start&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<3)onPlacementChange(rotatePlacement(p,evidence.width,evidence.height,EVIDENCE_AREA,(p.rotation+90)%360));endDrag();}} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onClick={event=>{if(event.detail===0)onPlacementChange(rotatePlacement(p,evidence.width,evidence.height,EVIDENCE_AREA,(p.rotation+90)%360));}}><RotateCw size={18}/></button>
          </div>}
          {!ready&&!error&&<p role="status">Menyiapkan pratinjau PDF…</p>}
          {error&&<p className="auth-error" role="alert">Pratinjau gagal: {error}</p>}
        </div>
      </div>
    </div>
  </section>;
}
