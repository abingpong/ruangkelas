"use client";
import {useState} from "react";

type Props={name:string;photo?:string};
export default function LecturerAvatar({name,photo}:Props){
  const [failedPhoto,setFailedPhoto]=useState<string>();
  const initials=name.replace(/^(?:(?:prof|dr|ir)\.?\s*)+/gi,"").split(/[,\s]+/).filter(Boolean).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  return <span className="avatar lecturer-avatar">
    {photo&&failedPhoto!==photo?<img src={photo} alt={"Foto "+name} width={48} height={48} loading="lazy" decoding="async" onError={()=>setFailedPhoto(photo)}/>:<span role="img" aria-label={"Inisial "+name}>{initials||"?"}</span>}
  </span>;
}
