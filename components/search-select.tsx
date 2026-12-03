"use client";
import {useState} from "react";
import {Combobox} from "@base-ui/react/combobox";
import {Check,ChevronDown} from "lucide-react";
export type Choice={value:string;label:string};
type Props={options:Choice[];value?:string;defaultValue?:string;onChange?:(value:string)=>void;name?:string;label?:string;placeholder?:string;required?:boolean;disabled?:boolean;className?:string};
export default function SearchSelect({options,value,defaultValue="",onChange,name,label,placeholder="Pilih atau ketik untuk mencari…",required,disabled,className=""}:Props){
  const [internal,setInternal]=useState(defaultValue);
  const selected=options.find(option=>option.value===(value??internal))||null;
  return <div className={"search-select "+className}>
    <Combobox.Root items={options} value={selected} onValueChange={option=>{const next=option?.value??"";setInternal(next);onChange?.(next);}} name={name} required={required} disabled={disabled} isItemEqualToValue={(a,b)=>a.value===b.value} autoHighlight>
      <div className="choice-control"><Combobox.Input onFocus={event=>event.currentTarget.select()} aria-label={label} placeholder={placeholder}/><Combobox.Trigger aria-label={label?"Buka pilihan "+label:"Buka pilihan"}><ChevronDown size={15}/></Combobox.Trigger></div>
      <Combobox.Portal><Combobox.Positioner className="choice-positioner" sideOffset={6} align="start"><Combobox.Popup className="choice-popup" onKeyDown={e=>{if(e.key==="Escape")e.stopPropagation();}}><Combobox.Empty className="choice-empty">Tidak ada pilihan yang cocok.</Combobox.Empty><Combobox.List className="choice-list">{(option:Choice)=><Combobox.Item className="choice-item" key={option.value} value={option}><span>{option.label}</span><Combobox.ItemIndicator><Check size={14}/></Combobox.ItemIndicator></Combobox.Item>}</Combobox.List></Combobox.Popup></Combobox.Positioner></Combobox.Portal>
    </Combobox.Root>
  </div>;
}
