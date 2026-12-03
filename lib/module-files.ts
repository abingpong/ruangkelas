export const MAX_MODULE_SIZE=25*1024*1024;
export const MODULE_ACCEPT=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip";
const types:Record<string,string>={pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",txt:"text/plain",csv:"text/csv",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",zip:"application/zip"};
export function moduleMime(name:string){return types[name.split(".").pop()?.toLowerCase()||""];}
export function canPreview(mime:string){return ["application/pdf","image/png","image/jpeg","image/webp","text/plain","text/csv"].includes(mime);}
export function fileSize(size:number){return size>=1024*1024?(size/1024/1024).toFixed(1)+" MB":Math.max(1,Math.ceil(size/1024))+" KB";}
export function validSignature(bytes:Uint8Array,mime:string){
  if(mime==="application/pdf")return new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";
  if(mime==="image/png")return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  if(mime==="image/jpeg")return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(mime==="image/webp")return new TextDecoder().decode(bytes.slice(0,4))==="RIFF"&&new TextDecoder().decode(bytes.slice(8,12))==="WEBP";
  if(mime.includes("openxmlformats")||mime==="application/zip")return bytes[0]===80&&bytes[1]===75;
  if(["application/msword","application/vnd.ms-powerpoint","application/vnd.ms-excel"].includes(mime))return [208,207,17,224,161,177,26,225].every((v,i)=>bytes[i]===v);
  return true;
}
