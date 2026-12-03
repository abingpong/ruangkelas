import { cookies } from "next/headers";
import { env } from "cloudflare:workers";
import { isTrustedRequestOrigin } from "./request-origin";
import { isClassStudent } from "./class-roster";

import {SESSION_COOKIE,GUEST_COOKIE} from "./auth-sessions";
export {SESSION_COOKIE,SESSION_AGE,sessionCookie,createSession,GUEST_COOKIE,guestCookie} from "./auth-sessions";
export async function isGuestVisitor(){
  return (await cookies()).get(GUEST_COOKIE)?.value==="1";
}
import {digest} from "./passwords";
export {digest,equalHash,hashPassword,randomToken} from "./passwords";
export async function getClassUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !env.DB) return null;
  const user = await env.DB.prepare("SELECT m.id AS userId,m.name AS displayName,m.nrp,m.role,m.must_change_password AS mustChangePassword FROM auth_sessions s JOIN members m ON m.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND m.password_hash IS NOT NULL").bind(await digest(token), Date.now()).first<{userId:string;displayName:string;nrp:string;role:string;mustChangePassword:number}>();
  return user && isClassStudent(user.nrp) ? user : null;
}
export function sameOrigin(request: Request) {
  return isTrustedRequestOrigin(request, env.CLASS_PUBLIC_ORIGINS);
}
export async function rateLimit(db: D1Database, key: string, max: number, windowMs: number) {
  const now = Date.now();
  const row = await db.prepare("INSERT INTO auth_limits(key,attempts,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END,reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING attempts").bind(key,now+windowMs,now,now).first<{attempts:number}>();
  return Boolean(row && row.attempts <= max);
}
