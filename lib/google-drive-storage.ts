export type DriveConfig={clientId:string;clientSecret:string;refreshToken:string;rootId:string};
export type DriveContext={semesterId:string;semesterName:string;courseId:string;courseName:string;fileName:string};
type ByteRange={offset:number;length:number};
type DriveFile={id:string;name:string;mimeType:string;parents?:string[];trashed?:boolean;size?:string;appProperties?:Record<string,string>};
export class StorageError extends Error{status:number;constructor(message:string,status=503){super(message);this.status=status;this.name="StorageError";}}
let cached:{key:string;token:string;expiresAt:number}|undefined;
let refreshing:{key:string;promise:Promise<string>}|undefined;
const ROOT="https://www.googleapis.com/drive/v3";
const FOLDER="application/vnd.google-apps.folder";
const fingerprint=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),byte=>byte.toString(16).padStart(2,"0")).join("");
const safeId=(id:string)=>/^[A-Za-z0-9_-]{10,200}$/.test(id);
const cleanName=(name:string)=>name.normalize("NFKC").replace(/[\u0000-\u001f\u007f/\\]/g," ").replace(/\s+/g," ").trim().slice(0,150);

function logConnectionFailure(error:unknown,stage:string,config:DriveConfig,token=""){
  let message=error instanceof Error?error.message:"Unknown network failure";
  for(const secret of [config.clientSecret,config.refreshToken,token])if(secret)message=message.split(secret).join("[redacted]");
  message=message.replace(/https?:\/\/[^\s)]+/g,"[url]").slice(0,350);
  console.error("Drive connection failure",JSON.stringify({stage,name:error instanceof Error?error.name:"unknown",message}));
}

async function accessToken(config:DriveConfig){
  const key=config.clientId+":"+config.refreshToken;
  if(cached?.key===key&&cached.expiresAt>Date.now()+60_000)return cached.token;
  if(refreshing?.key===key)return refreshing.promise;
  const promise=(async()=>{
    let response:Response;
    try{response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,refresh_token:config.refreshToken,grant_type:"refresh_token"}),signal:AbortSignal.timeout(20_000)});}catch(error){logConnectionFailure(error,"oauth-refresh",config);throw new StorageError("Google Drive belum dapat dihubungi. Coba lagi sebentar.");}
    const result=await response.json() as {access_token?:string;expires_in?:number;error?:string};
    if(!response.ok||!result.access_token)throw new StorageError(result.error==="invalid_grant"?"Koneksi Google Drive perlu dihubungkan kembali oleh pengurus.":"Koneksi Google Drive belum siap. Hubungi pengurus.");
    cached={key,token:result.access_token,expiresAt:Date.now()+(result.expires_in||3600)*1000};
    return result.access_token;
  })();
  refreshing={key,promise};
  try{return await promise;}finally{if(refreshing?.promise===promise)refreshing=undefined;}
}
async function failure(response:Response):Promise<never>{
  const body=await response.json().catch(()=>null) as {error?:{errors?:{reason?:string}[]}}|null;
  const reasons=body?.error?.errors?.map(item=>item.reason)||[];
  if(reasons.includes("storageQuotaExceeded"))throw new StorageError("Penyimpanan Google Drive penuh. Pengurus perlu mengosongkan ruang, termasuk Sampah Drive.",507);
  if(response.status===429||reasons.some(reason=>reason==="rateLimitExceeded"||reason==="userRateLimitExceeded"))throw new StorageError("Google Drive sedang membatasi unggahan. Coba lagi sebentar.",429);
  throw new StorageError("File belum dapat diproses di Google Drive. Coba lagi atau hubungi pengurus.");
}
export function googleDriveStorage(config:DriveConfig,db:D1Database){
  if(!safeId(config.rootId))throw new StorageError("Folder utama Google Drive belum dikonfigurasi.");
  async function request(url:string,init:RequestInit={}){
    const token=await accessToken(config);
    const headers=new Headers(init.headers);headers.set("Authorization","Bearer "+token);
    const target=new URL(url);
    const stage=target.pathname.includes("/upload/")?(target.searchParams.has("upload_id")?"upload-content":"upload-session"):target.pathname.endsWith("generateIds")?"folder-id":"file-metadata";
    try{
      // Workers supports manual/follow, not redirect:error. Reject redirects explicitly.
      const response=await fetch(url,{...init,headers,redirect:"manual",signal:AbortSignal.timeout(60_000)});
      if(response.status>=300&&response.status<400){
        await response.body?.cancel();
        console.error("Drive redirect rejected",JSON.stringify({stage,status:response.status}));
        throw new StorageError("Respons Google Drive tidak sesuai. Hubungi pengurus.");
      }
      return response;
    }catch(error){
      if(error instanceof StorageError)throw error;
      logConnectionFailure(error,stage,config,token);
      throw new StorageError("Google Drive belum dapat dihubungi. Coba lagi sebentar.");
    }
  }
  async function metadata(id:string){
    if(!safeId(id))throw new StorageError("Identitas file tidak valid.",400);
    const response=await request(ROOT+"/files/"+id+"?fields=id,name,mimeType,parents,trashed,size,appProperties");
    if(response.status===404){await response.body?.cancel();return null;}
    if(!response.ok)return failure(response);
    return response.json() as Promise<DriveFile>;
  }
  async function generateId(){
    const response=await request(ROOT+"/files/generateIds?count=1&space=drive&type=files");
    if(!response.ok)return failure(response);
    const value=await response.json() as {ids:string[]};
    if(!safeId(value.ids?.[0]||""))throw new StorageError("Identitas file Drive belum tersedia.");
    return value.ids[0];
  }
  async function folder(key:string,name:string,parentId:string){
    type Mapping={drive_id:string};
    let mapping=await db.prepare("SELECT drive_id FROM drive_folders WHERE folder_key=?").bind(key).first<Mapping>();
    if(!mapping){
      const id=await generateId();
      // Concurrent uploads choose one pre-generated ID; Drive returns 409 to duplicate creates.
      await db.prepare("INSERT OR IGNORE INTO drive_folders(folder_key,drive_id) VALUES (?,?)").bind(key,id).run();
      mapping=await db.prepare("SELECT drive_id FROM drive_folders WHERE folder_key=?").bind(key).first<Mapping>();
    }
    if(!mapping)throw new StorageError("Folder Drive belum dapat disiapkan.");
    const id=mapping.drive_id,wanted=cleanName(name)||"Tanpa nama";
    let existing=await metadata(id);
    if(!existing){
      const response=await request(ROOT+"/files?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,name:wanted,mimeType:FOLDER,parents:[parentId],appProperties:{webkelasFolderKey:await fingerprint(key)}})});
      if(!response.ok&&response.status!==409)return failure(response);
      await response.body?.cancel();existing=await metadata(id);
    }
    if(!existing||existing.mimeType!==FOLDER||!existing.parents?.includes(parentId))throw new StorageError("Susunan folder Google Drive berubah. Hubungi pengurus.");
    if(existing.trashed||existing.name!==wanted){
      const response=await request(ROOT+"/files/"+id+"?fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:wanted,trashed:false})});
      if(!response.ok)return failure(response);await response.body?.cancel();
    }
    return id;
  }
  async function checkFile(key:string){
    if(!key.startsWith("drive:"))throw new StorageError("Penyimpanan file tidak sesuai.",400);
    const file=await metadata(key.slice(6));
    if(!file||file.trashed)return null;
    if(file.appProperties?.webkelasRoot!==config.rootId)throw new StorageError("File bukan milik folder kelas.",403);
    return file;
  }
  async function trash(id:string){
    const response=await request(ROOT+"/files/"+id+"?fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})});
    if(response.status===404){await response.body?.cancel();return;}
    if(!response.ok)return failure(response);await response.body?.cancel();
  }
  return {
    async put(_key:string,file:File,mime:string,context:DriveContext){
      const root=await metadata(config.rootId);
      if(!root||root.trashed||root.mimeType!==FOLDER)throw new StorageError("Folder utama Google Drive tidak tersedia. Hubungi pengurus.");
      const semesterKey=config.rootId+":semester:"+context.semesterId;
      const semesterFolder=await folder(semesterKey,context.semesterName,config.rootId);
      const courseFolder=await folder(semesterKey+":course:"+(context.courseId||"general"),context.courseName||"Umum",semesterFolder);
      const id=await generateId();
      let uploaded=false;
      try{
        const start=await request("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size",{method:"POST",headers:{"Content-Type":"application/json; charset=UTF-8","X-Upload-Content-Type":mime,"X-Upload-Content-Length":String(file.size)},body:JSON.stringify({id,name:context.fileName,mimeType:mime,parents:[courseFolder],appProperties:{webkelasRoot:config.rootId,webkelasModuleKey:await fingerprint(_key)}})});
        if(!start.ok)return failure(start);
        const session=start.headers.get("Location");await start.body?.cancel();
        if(!session||new URL(session).origin!=="https://www.googleapis.com"||!new URL(session).pathname.startsWith("/upload/drive/v3/files"))throw new StorageError("Tujuan unggahan Drive tidak valid.");
        const response=await request(session,{method:"PUT",headers:{"Content-Type":mime,"Content-Length":String(file.size)},body:file});
        if(!response.ok)return failure(response);
        const result=await response.json() as {id:string;size:string};
        if(result.id!==id||Number(result.size)!==file.size)throw new StorageError("Unggahan Drive belum lengkap. Coba lagi.");
        uploaded=true;
        return {objectKey:"drive:"+id,storagePath:[root.name,cleanName(context.semesterName),cleanName(context.courseName)||"Umum",context.fileName].join(" / ")};
      }finally{if(!uploaded)try{await trash(id);}catch{console.error("Drive incomplete upload cleanup failed");}}
    },
    async head(key:string){const file=await checkFile(key);return file?{size:Number(file.size),httpEtag:""}:null;},
    async get(key:string,range?:ByteRange){
      if(!await checkFile(key))return null;
      const response=await request(ROOT+"/files/"+key.slice(6)+"?alt=media",{headers:range?{Range:`bytes=${range.offset}-${range.offset+range.length-1}`}:{}});
      if(response.status===404){await response.body?.cancel();return null;}
      if(!response.ok)return failure(response);
      if(range&&response.status!==206){await response.body?.cancel();throw new StorageError("Pratinjau sebagian file belum tersedia.");}
      return {body:response.body};
    },
    async delete(key:string){const file=await checkFile(key);if(file)await trash(file.id);},
    async move(key:string,context:DriveContext){
      const file=await checkFile(key);if(!file)throw new StorageError("File Drive tidak ditemukan.",404);
      const semesterKey=config.rootId+":semester:"+context.semesterId;
      const semesterFolder=await folder(semesterKey,context.semesterName,config.rootId);
      const destination=await folder(semesterKey+":course:"+(context.courseId||"general"),context.courseName||"Umum",semesterFolder);
      const previous=file.parents?.filter(id=>id!==destination)||[];
      if(!file.parents?.includes(destination)||previous.length){
        const query=new URLSearchParams({fields:"id",addParents:destination});
        if(previous.length)query.set("removeParents",previous.join(","));
        const response=await request(ROOT+"/files/"+file.id+"?"+query,{method:"PATCH",headers:{"Content-Type":"application/json"},body:"{}"});
        if(!response.ok)return failure(response);await response.body?.cancel();
      }
      const root=await metadata(config.rootId);
      return [root?.name||"Ruang Kelas",cleanName(context.semesterName),cleanName(context.courseName)||"Umum",file.name].join(" / ");
    },
  };
}
