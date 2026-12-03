import {env} from "cloudflare:workers";
import {getClassUser,sameOrigin,rateLimit} from "../../../../lib/class-auth";
import {signatureResponse} from "../../../../lib/skem-signature-service";
export const dynamic="force-dynamic";
async function handle(request:Request){
  const user=await getClassUser();
  return signatureResponse(request,{user,db:env.DB,trusted:request.method==="GET"||sameOrigin(request),allowMutation:async()=>Boolean(user&&env.DB&&await rateLimit(env.DB,"skem-signature:"+user.userId,30,60*60*1000))});
}
export const GET=handle;
export const PUT=handle;
export const DELETE=handle;
