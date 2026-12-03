import {moduleStorage,StorageError} from "../../../../lib/module-storage";
import {env} from "cloudflare:workers";
import {getClassUser} from "../../../../lib/class-auth";
import {canPreview} from "../../../../lib/module-files";
export const dynamic="force-dynamic";
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,context:Context){return serve(request,context,false);}
export async function HEAD(request:Request,context:Context){return serve(request,context,true);}
async function serve(request:Request,context:Context,head:boolean){
  const failure=(error:string,status:number)=>Response.json({error},{status,headers:{"Cache-Control":"no-store"}});
  try{
    const user=await getClassUser();
    if(!user)return failure("Silakan masuk terlebih dahulu.",401);
    if(user.mustChangePassword)return failure("Ganti password sementara terlebih dahulu.",403);
    const {id}=await context.params;
    const storage=moduleStorage();
    if(!env.DB||!storage)return failure("Penyimpanan file belum tersedia.",503);
    const file=await env.DB.prepare("SELECT f.* FROM module_files f JOIN records r ON r.id=f.module_id WHERE f.id=? AND r.kind='modules' AND json_extract(r.payload,'$.fileId')=f.id").bind(id).first<{object_key:string;name:string;mime:string;size:number}>();
    if(!file)return failure("File tidak ditemukan.",404);
    const metadata=await storage.head(file.object_key);
    if(!metadata)return failure("File tidak ditemukan di penyimpanan.",404);
    const headers=new Headers({"Content-Type":file.mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"SAMEORIGIN","Accept-Ranges":"bytes",...(metadata.httpEtag?{"ETag":metadata.httpEtag}:{})});
    const inline=canPreview(file.mime)&&!new URL(request.url).searchParams.has("download");
    headers.set("Content-Disposition",(inline?"inline":"attachment")+"; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16)));
    let range:{offset:number;length:number}|undefined;
    const requested=request.headers.get("range");
    if(requested){
      const match=/^bytes=(\d*)-(\d*)$/.exec(requested);
      if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{"Content-Range":`bytes */${metadata.size}`}});
      const start=match[1]?Number(match[1]):Math.max(0,metadata.size-Number(match[2]));
      const end=match[1]?(match[2]?Math.min(Number(match[2]),metadata.size-1):metadata.size-1):metadata.size-1;
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=metadata.size)return new Response(null,{status:416,headers:{"Content-Range":`bytes */${metadata.size}`}});
      range={offset:start,length:end-start+1};
      headers.set("Content-Range",`bytes ${start}-${end}/${metadata.size}`);
    }
    headers.set("Content-Length",String(range?.length??metadata.size));
    if(head)return new Response(null,{status:range?206:200,headers});
    const object=await storage.get(file.object_key,range);
    if(!object||!("body" in object))return failure("File tidak ditemukan.",404);
    return new Response(object.body,{status:range?206:200,headers});
  }catch(e){console.error("Module preview",e);return failure(e instanceof StorageError?e.message:"File belum dapat dibuka. Coba lagi.",e instanceof StorageError?e.status:500);}
}
