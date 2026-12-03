"use client";
import {useLayoutEffect,useRef,type PointerEvent,type ReactNode} from "react";

type Props={id?:string;active:string;className:string;label:string;children:ReactNode;trackPointer?:boolean};

/** One persistent indicator moves between the active navigation buttons. */
export default function SlidingNavigation({id,active,className,label,children,trackPointer}:Props){
  const container=useRef<HTMLElement>(null);
  const bubble=useRef<HTMLSpanElement>(null);
  const movement=useRef<Animation|null>(null);
  const visible=useRef(false);
  const lastTarget=useRef<{x:number;y:number;width:number;height:number}|null>(null);

  useLayoutEffect(()=>{
    const nav=container.current;
    const indicator=bubble.current;
    if(!nav||!indicator)return;
    let disposed=false;
    let frame=0;
    const measure=()=>{
      if(disposed)return;
      const target=Array.from(nav.querySelectorAll<HTMLElement>("[data-nav-id]")).find(button=>button.dataset.navId===active);
      const bounds=nav.getBoundingClientRect();
      if(!target||!bounds.width||!bounds.height){
        movement.current?.cancel();
        indicator.style.opacity="0";
        visible.current=false;
        return;
      }
      const next=target.getBoundingClientRect();
      const previous=indicator.getBoundingClientRect();
      const x=next.left-bounds.left+nav.scrollLeft;
      const y=next.top-bounds.top+nav.scrollTop;
      if(!next.width||!next.height)return;
      const last=lastTarget.current;
      if(visible.current&&last&&Math.abs(last.x-x)<.5&&Math.abs(last.y-y)<.5&&Math.abs(last.width-next.width)<.5&&Math.abs(last.height-next.height)<.5)return;
      lastTarget.current={x,y,width:next.width,height:next.height};
      const destination=`translate(${x}px, ${y}px)`;
      const positionChanged=!last||Math.abs(last.x-x)>=.5||Math.abs(last.y-y)>=.5||Math.abs(last.height-next.height)>=.5;
      const shouldAnimate=positionChanged&&visible.current&&previous.width>0&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if(positionChanged)movement.current?.cancel();
      indicator.style.width=next.width+"px";
      indicator.style.height=next.height+"px";
      indicator.style.transform=destination;
      indicator.style.opacity="1";
      if(shouldAnimate){
        const fromX=previous.left-bounds.left+nav.scrollLeft;
        const fromY=previous.top-bounds.top+nav.scrollTop;
        const stretch=Math.min(1.48,1+Math.abs(y-fromY)/150);
        const middleY=(fromY+y)/2-next.height*(stretch-1)/2;
        movement.current=indicator.animate([
          {transform:`translate(${fromX}px, ${fromY}px) scale(${previous.width/next.width}, ${previous.height/next.height})`},
          {transform:`translate(${(fromX+x)/2}px, ${middleY}px) scale(1, ${stretch})`,offset:.5},
          {transform:destination+" scale(1, 1)"},
        ],{duration:320,easing:"cubic-bezier(.23, .78, .32, 1)"});
      }
      visible.current=true;
    };
    measure();
    const scheduleMeasure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    const observer=new ResizeObserver(scheduleMeasure);
    observer.observe(nav);
    nav.querySelectorAll("[data-nav-id]").forEach(button=>observer.observe(button));
    document.fonts.ready.then(()=>{if(!disposed)scheduleMeasure();});
    return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();};
  },[active]);

  useLayoutEffect(()=>()=>movement.current?.cancel(),[]);

  function moveReflection(event:PointerEvent<HTMLElement>){
    if(event.pointerType!=="mouse"||!(event.target instanceof Element))return;
    const button=event.target.closest<HTMLButtonElement>("button:not(:disabled)");
    if(!button)return;
    const {left,top}=button.getBoundingClientRect();
    button.style.setProperty("--sidebar-light-x",Math.round(event.clientX-left)+"px");
    button.style.setProperty("--sidebar-light-y",Math.round(event.clientY-top)+"px");
  }

  return <nav id={id} ref={container} className={className} aria-label={label} onPointerMove={trackPointer?moveReflection:undefined}>
    <span ref={bubble} className="nav-bubble" aria-hidden="true"/>
    {children}
  </nav>;
}
