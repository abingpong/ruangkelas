import {env} from "cloudflare:workers";
import {getClassUser,rateLimit,sameOrigin} from "../../../../lib/class-auth";
import {recoveryResponse} from "../../../../lib/password-recovery-service";

export const dynamic="force-dynamic";
export async function POST(request:Request){
  return recoveryResponse(request,{
    user:await getClassUser(),db:env.DB,trusted:sameOrigin(request),publicOrigins:env.CLASS_PUBLIC_ORIGINS||"",
    allowMutation:(key,max,windowMs)=>rateLimit(env.DB!,key,max,windowMs),
  });
}
