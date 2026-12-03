"use client";
import {RotateCw,ScanLine} from "lucide-react";
import {clampPlacement,fitPlacement,rotatePlacement,type Area,type Placement} from "../lib/skem-model";
type Props={placement:Placement;width:number;height:number;area:Area;resetArea?:Area;rotate?:boolean;onChange:(placement:Placement)=>void;label:string};
export default function SkemPlacementControls({placement:p,width,height,area,resetArea=area,rotate=false,onChange,label}:Props){
  const fitted=fitPlacement(width,height,area,p.rotation),scale=Math.round(p.width/fitted.width*100);
  const availableX=area.width-p.width,availableY=area.height-p.height;
  const x=availableX>0?Math.round((p.x-area.x)/availableX*100):50,y=availableY>0?Math.round((p.y-area.y)/availableY*100):50;
  return <fieldset className="skem-placement"><legend>{label}</legend>
    <div className="skem-placement-sliders">
      <label>Geser horizontal <span>{x}%</span><input aria-label={label+": geser horizontal"} type="range" min={0} max={100} step={1} value={x} disabled={availableX<.1} onChange={e=>onChange(clampPlacement({...p,x:area.x+availableX*Number(e.target.value)/100},area))}/></label>
      <label>Geser vertikal <span>{y}%</span><input aria-label={label+": geser vertikal"} type="range" min={0} max={100} step={1} value={y} disabled={availableY<.1} onChange={e=>onChange(clampPlacement({...p,y:area.y+availableY*Number(e.target.value)/100},area))}/></label>
      <label>Ukuran <span>{scale}%</span><input aria-label={label+": ukuran"} type="range" min={10} max={100} step={1} value={Math.max(10,scale)} onChange={e=>{const factor=Number(e.target.value)/100;onChange(clampPlacement({...p,width:fitted.width*factor,height:fitted.height*factor},area));}}/></label>
      {rotate&&<label>Rotasi <span>{Math.round(p.rotation)}°</span><input aria-label={label+": rotasi"} type="range" min={0} max={359} step={1} value={p.rotation} onChange={e=>onChange(rotatePlacement(p,width,height,area,Number(e.target.value)))}/></label>}
    </div>
    <div className="skem-actions">
      <button type="button" className="secondary" onClick={()=>onChange(fitPlacement(width,height,resetArea,p.rotation))}><ScanLine size={15}/>Pas otomatis</button>
      {rotate&&<button type="button" className="secondary" onClick={()=>onChange(rotatePlacement(p,width,height,area,(p.rotation+90)%360))}><RotateCw size={15}/>Putar 90°</button>}
    </div>
  </fieldset>;
}
