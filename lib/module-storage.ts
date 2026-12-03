import {env} from "cloudflare:workers";
import {googleDriveStorage,StorageError,type DriveContext} from "./google-drive-storage";
export {StorageError} from "./google-drive-storage";
type ByteRange={offset:number;length:number};
/** Online files live in Drive; the existing R2 emulator remains available for local files. */
export function moduleStorage(){
  const configured=Boolean(env.GOOGLE_DRIVE_CLIENT_ID||env.GOOGLE_DRIVE_CLIENT_SECRET||env.GOOGLE_DRIVE_REFRESH_TOKEN||env.GOOGLE_DRIVE_ROOT_ID);
  let drive:ReturnType<typeof googleDriveStorage>|null=null;
  if(configured){
    if(!env.DB||!env.GOOGLE_DRIVE_CLIENT_ID||!env.GOOGLE_DRIVE_CLIENT_SECRET||!env.GOOGLE_DRIVE_REFRESH_TOKEN||!env.GOOGLE_DRIVE_ROOT_ID)throw new StorageError("Koneksi Google Drive belum lengkap. Hubungi pengurus.");
    drive=googleDriveStorage({clientId:env.GOOGLE_DRIVE_CLIENT_ID,clientSecret:env.GOOGLE_DRIVE_CLIENT_SECRET,refreshToken:env.GOOGLE_DRIVE_REFRESH_TOKEN,rootId:env.GOOGLE_DRIVE_ROOT_ID},env.DB);
  }
  const bucket=env.BUCKET;
  if(!drive&&!bucket)return null;
  function driveFor(key:string){if(!key.startsWith("drive:"))return null;if(!drive)throw new StorageError("Hubungkan kembali Google Drive untuk membuka file ini.");return drive;}
  return {
    provider:drive?"google-drive":"local",
    limitBytes:drive?10*1024*1024*1024:900*1024*1024,
    async put(key:string,file:File,mime:string,context:DriveContext){
      if(drive)return drive.put(key,file,mime,context);
      if(!bucket)throw new StorageError("Penyimpanan file belum tersedia.");
      await bucket.put(key,file.stream(),{httpMetadata:{contentType:mime}});
      return {objectKey:key,storagePath:""};
    },
    async head(key:string){const source=driveFor(key);return source?source.head(key):await bucket?.head(key)||null;},
    async get(key:string,range?:ByteRange){const source=driveFor(key);return source?source.get(key,range):await bucket?.get(key,range?{range}:undefined)||null;},
    async delete(key:string){const source=driveFor(key);if(source)await source.delete(key);else if(bucket)await bucket.delete(key);else throw new StorageError("Penyimpanan file belum tersedia.");},
    async move(key:string,context:DriveContext){const source=driveFor(key);return source?source.move(key,context):"";},
  };
}
