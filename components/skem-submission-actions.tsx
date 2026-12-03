"use client";
import {useState} from "react";
import {ArrowUpRight,Upload} from "lucide-react";
import {isGuestDemo} from "../lib/guest-demo";
import {useSkemLinks} from "../lib/use-skem-links";

export function SkemDriveUploadLink(){
  const [note,setNote]=useState(false);
  const {driveUploadUrl}=useSkemLinks();
  if(isGuestDemo())return <><button type="button" className="button" onClick={()=>setNote(true)}><Upload size={16} aria-hidden="true"/>Unggah SKEM ke Drive</button>{note&&<DemoNote/>}</>;
  if(!driveUploadUrl)return null;
  return <a className="button" href={driveUploadUrl} target="_blank" rel="noreferrer">
    <Upload size={16} aria-hidden="true"/>Unggah SKEM ke Drive
  </a>;
}

function DemoNote(){
  return <small className="skem-note" role="status">Simulasi: di akun kelas, tombol ini membuka folder Drive atau formulir resmi.</small>;
}

export default function SkemSubmissionActions(){
  const [note,setNote]=useState(false);
  if(isGuestDemo())return <div className="skem-submission-actions">
    <button type="button" className="button" onClick={()=>setNote(true)}><Upload size={16} aria-hidden="true"/>Unggah SKEM ke Drive</button>
    <button type="button" className="button secondary" onClick={()=>setNote(true)}>Ajukan SKEM<ArrowUpRight size={15} aria-hidden="true"/></button>
    {note&&<DemoNote/>}
  </div>;
  return <div className="skem-submission-actions">
    <SkemDriveUploadLink/>
    <a className="button secondary" href="https://pens.id/skem-daftar" target="_blank" rel="noreferrer">
      Ajukan SKEM<ArrowUpRight size={15} aria-hidden="true"/>
    </a>
  </div>;
}
