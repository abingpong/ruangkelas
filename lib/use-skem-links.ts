"use client";
import {useEffect,useState} from "react";

export type SkemLinks={whatsapp:string;driveUploadUrl:string};
const empty:SkemLinks={whatsapp:"",driveUploadUrl:""};
let pending:Promise<SkemLinks>|null=null;

function loadSkemLinks(){
  pending??=fetch("/api/skem/links").then(async response=>response.ok?await response.json() as SkemLinks:empty).catch(()=>empty);
  return pending;
}

export function useSkemLinks(){
  const [links,setLinks]=useState<SkemLinks>(empty);
  useEffect(()=>{let active=true;void loadSkemLinks().then(value=>{if(active)setLinks(value);});return()=>{active=false;};},[]);
  return links;
}
