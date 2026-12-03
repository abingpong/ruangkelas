"use client";
import {useCallback,useEffect,useRef,useState} from "react";

/** Keep the dialog mounted through its exit; a new open cancels a pending close. */
export function useAnimatedModal<T>(){
  const [modal,updateModal]=useState<T|null>(null);
  const sequence=useRef(0);
  const closing=useRef(false);
  const animations=useRef<Animation[]>([]);
  const setModal=useCallback((next:T|null)=>{
    if(next!==null){
      sequence.current++;
      closing.current=false;
      animations.current.forEach(animation=>animation.cancel());
      animations.current=[];
      updateModal(next);
      return;
    }
    if(closing.current)return;
    const backdrop=document.querySelector<HTMLElement>(".modal-backdrop");
    const dialog=backdrop?.querySelector<HTMLElement>(".dialog");
    if(!backdrop||!dialog||window.matchMedia("(prefers-reduced-motion: reduce)").matches){updateModal(null);return;}
    closing.current=true;
    const current=++sequence.current;
    const style=getComputedStyle(dialog);
    animations.current=[
      backdrop.animate([{opacity:getComputedStyle(backdrop).opacity},{opacity:0}],{duration:150,fill:"forwards",easing:"ease-out"}),
      dialog.animate([{opacity:style.opacity,transform:style.transform},{opacity:0,transform:"translateY(10px) scale(.99)"}],{duration:150,fill:"forwards",easing:"cubic-bezier(.4,0,1,1)"}),
    ];
    Promise.allSettled(animations.current.map(animation=>animation.finished)).then(()=>{
      if(sequence.current!==current)return;
      closing.current=false;
      animations.current=[];
      updateModal(null);
    });
  },[]);
  useEffect(()=>()=>{sequence.current++;animations.current.forEach(animation=>animation.cancel());},[]);
  return [modal,setModal] as const;
}
