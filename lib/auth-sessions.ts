import {digest,randomToken} from "./passwords.ts";

export const SESSION_COOKIE="class_session";
export const SESSION_AGE=7*24*60*60;

export function sessionCookie(token:string,request:Request,age:number){
  const secure=new URL(request.url).protocol==="https:"?"; Secure":"";
  return SESSION_COOKIE+"="+token+"; Path=/; HttpOnly; SameSite=Lax; Max-Age="+age+secure;
}

export async function createSession(db:D1Database,userId:string,request:Request,verifiedPasswordHash:string){
  const token=randomToken();
  const results=await db.batch([
    db.prepare("DELETE FROM auth_sessions WHERE expires_at<?").bind(Date.now()),
    // A login verified before a concurrent password reset must not create a session afterward.
    db.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at) SELECT ?,id,? FROM members WHERE id=? AND password_hash=?")
      .bind(await digest(token),Date.now()+SESSION_AGE*1000,userId,verifiedPasswordHash),
  ]);
  return results[1].meta.changes===1?sessionCookie(token,request,SESSION_AGE):null;
}

// Guest access is anonymous and read-only: the cookie only marks "guest mode" and grants nothing a click on
// "Masuk sebagai tamu" would not. getClassUser() never accepts it, so every member-only route stays closed.
export const GUEST_COOKIE="class_guest";
export const GUEST_AGE=24*60*60;
export function guestCookie(request:Request,age:number){
  const secure=new URL(request.url).protocol==="https:"?"; Secure":"";
  return GUEST_COOKIE+"="+(age?"1":"")+"; Path=/; HttpOnly; SameSite=Lax; Max-Age="+age+secure;
}
