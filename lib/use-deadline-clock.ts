"use client";
import {useEffect,useState} from "react";
import {DAY_MS,DEADLINE_GRACE_MS} from "./task-reminders";
const emptyRecords:{kind?:string;due?:string}[]=[];

/** Re-render at the next deadline, including when a sleeping tab is reopened. */
export function useDeadlineClock(records:readonly {kind?:string;due?:string}[]=emptyRecords){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    const update=()=>{
      if(timer!==undefined)clearTimeout(timer);
      const current=Date.now();setNow(current);
      let next=Infinity;
      for(const record of records){
        if(record.kind!=="tasks"||!record.due)continue;
        const deadline=Date.parse(record.due);
        if(Number.isFinite(deadline))for(const threshold of [deadline-3*DAY_MS,deadline-DAY_MS,deadline,deadline+DEADLINE_GRACE_MS+1])if(threshold>current)next=Math.min(next,threshold);
      }
      if(Number.isFinite(next))timer=setTimeout(update,Math.min(2147483647,Math.max(1,next-current+1)));
    };
    const resume=()=>{if(document.visibilityState==="visible")update();};
    update();window.addEventListener("focus",update);document.addEventListener("visibilitychange",resume);
    return()=>{if(timer!==undefined)clearTimeout(timer);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",resume);};
  },[records]);
  return now;
}
