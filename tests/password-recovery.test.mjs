import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {hashPassword,digest} from '../lib/passwords.ts';

const admin={userId:'owner',nrp:'3225600080',role:'admin',mustChangePassword:0};
const oldPassword='password-lama-123',newPassword='password-baru-456';
const ownerOrigin='https://tekkomc.web.id';
const request=(body,origin=ownerOrigin)=>new Request('https://worker.example/api/auth/recovery',{
  method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(body),
});

async function setup(t){
  const {recoveryResponse}=await import('../lib/password-recovery-service.ts');
  const db=sqliteD1();t.after(()=>db.close());
  db.exec(`CREATE TABLE members(id TEXT PRIMARY KEY,nrp TEXT NOT NULL,role TEXT NOT NULL,password_hash TEXT,must_change_password INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at INTEGER NOT NULL);`);
  db.exec(await readFile('drizzle/0009_password_recovery.sql','utf8'));
  const oldHash=await hashPassword(oldPassword);
  for(const [id,nrp,role] of [['owner',admin.nrp,'admin'],['student','3225600078','student'],['other','3225600079','student']]){
    await db.prepare('INSERT INTO members(id,nrp,role,password_hash) VALUES (?,?,?,?)').bind(id,nrp,role,oldHash).run();
    await db.prepare('INSERT INTO auth_sessions VALUES (?,?,?)').bind('session:'+id,id,Date.now()+600000).run();
  }
  const context={db,user:admin,trusted:true,publicOrigins:ownerOrigin,allowMutation:async()=>true};
  const call=(body,overrides={})=>recoveryResponse(request(body),{...context,...overrides});
  const issue=async(nrp='3225600078')=>{
    const response=await call({action:'issue',nrp,verified:true});assert.equal(response.status,200);
    const result=await response.json();return {...result,token:new URL(result.resetUrl).hash.slice('#token='.length)};
  };
  const redeem=(token,overrides={})=>call({action:'redeem',token,password:newPassword,confirm:newPassword,...overrides},{user:null});
  return {db,context,call,issue,redeem,oldHash,recoveryResponse};
}

test('only the named admin with a permanent password can issue recovery links',async t=>{
  const {call,db}=await setup(t);
  for(const user of [null,{...admin,role:'student'},{...admin,nrp:'3225600078'},{...admin,mustChangePassword:1}]){
    const result=await call({action:'issue',nrp:'3225600078',verified:true},{user});
    assert.equal(result.status,user?403:401);
  }
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM password_resets').first()).n,0);
});

test('issuance requires verified identity, rejects self recovery and unknown students',async t=>{
  const {call}=await setup(t);
  for(const verified of [undefined,false,'true',1])assert.equal((await call({action:'issue',nrp:'3225600078',verified})).status,400);
  assert.equal((await call({action:'issue',nrp:admin.nrp,verified:true})).status,400);
  assert.equal((await call({action:'issue',nrp:'12345',verified:true})).status,404);
});

test('issuance stores a hash, expires in ten minutes and leaves credentials and sessions intact',async t=>{
  const {issue,db,oldHash}=await setup(t);
  const before=Date.now(),result=await issue(),link=new URL(result.resetUrl);
  assert.equal(link.origin,ownerOrigin);assert.equal(link.pathname,'/reset-password');assert.equal(link.search,'');
  assert.match(result.token,/^[a-f0-9]{64}$/);
  assert.ok(result.expiresAt>=before+600000&&result.expiresAt<=Date.now()+600000);
  const stored=await db.prepare('SELECT * FROM password_resets').first();
  assert.equal(stored.token_hash,await digest(result.token));assert.notEqual(stored.token_hash,result.token);
  assert.equal((await db.prepare("SELECT password_hash FROM members WHERE id='student'").first()).password_hash,oldHash);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM auth_sessions').first()).n,3);
});

test('recovery enforces trusted requests, bounded input, throttling and configured link domains',async t=>{
  const {call,recoveryResponse,context}=await setup(t);
  const issue={action:'issue',nrp:'3225600078',verified:true};
  assert.equal((await call(issue,{trusted:false})).status,403);
  assert.equal((await call(issue,{allowMutation:async()=>false})).status,429);
  assert.equal((await call({action:'redeem',token:'a'.repeat(64),password:newPassword,confirm:newPassword},{allowMutation:async()=>false})).status,429);
  assert.equal((await call(issue,{publicOrigins:''})).status,503);
  const spoofed=await recoveryResponse(request(issue,'https://evil.example'),context);
  assert.equal(new URL((await spoofed.json()).resetUrl).origin,ownerOrigin);
  for(const body of [null,[],{},'x'.repeat(5000)])assert.equal((await call(body)).status,typeof body==='string'?413:400);
});

test('redeeming a link changes only the target password, clears its sessions and cannot replay',async t=>{
  const {issue,redeem,db,oldHash}=await setup(t);const {token}=await issue();
  const response=await redeem(token);assert.equal(response.status,200);assert.equal(response.headers.has('Set-Cookie'),false);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  const student=await db.prepare("SELECT * FROM members WHERE id='student'").first();
  assert.equal(student.password_hash,await hashPassword(newPassword,student.password_hash));assert.equal(student.must_change_password,0);
  assert.equal((await db.prepare("SELECT password_hash FROM members WHERE id='other'").first()).password_hash,oldHash);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM auth_sessions').first()).n,2);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM password_resets').first()).n,0);
  assert.equal((await redeem(token)).status,400);
});

test('expired, malformed and replaced links do not change credentials or sessions',async t=>{
  const {issue,redeem,db,oldHash}=await setup(t);
  const first=await issue(),second=await issue();
  assert.equal((await redeem(first.token)).status,400);
  await db.prepare('UPDATE password_resets SET expires_at=?').bind(Date.now()-1).run();
  for(const token of [second.token,'','bad','f'.repeat(64)])assert.equal((await redeem(token)).status,400);
  assert.equal((await db.prepare("SELECT password_hash FROM members WHERE id='student'").first()).password_hash,oldHash);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM auth_sessions').first()).n,3);
});

test('a password changed through another flow invalidates an outstanding recovery link',async t=>{
  const {issue,redeem,db}=await setup(t);const {token}=await issue();
  const changed=await hashPassword('another-password');
  await db.prepare("UPDATE members SET password_hash=? WHERE id='student'").bind(changed).run();
  assert.equal((await redeem(token)).status,400);
  assert.equal((await db.prepare("SELECT password_hash FROM members WHERE id='student'").first()).password_hash,changed);
});

test('invalid new passwords keep the valid link usable',async t=>{
  const {issue,redeem}=await setup(t);const {token}=await issue();
  for(const password of ['short','x'.repeat(129),'3225600078',oldPassword])assert.equal((await redeem(token,{password,confirm:password})).status,400);
  assert.equal((await redeem(token,{confirm:'mismatch'})).status,400);
  assert.equal((await redeem(token)).status,200);
});

test('simultaneous redemptions have exactly one winner',async t=>{
  const {issue,redeem}=await setup(t);const {token}=await issue();
  const results=await Promise.all([redeem(token),redeem(token,{password:'different-valid-password',confirm:'different-valid-password'})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
});

test('a login that verified the old password cannot create a session after recovery',async t=>{
  const {createSession}=await import('../lib/auth-sessions.ts');
  const {db,issue,redeem,oldHash}=await setup(t);
  // Pause a real successful old-password check at the boundary before session insertion.
  assert.equal(await hashPassword(oldPassword,oldHash),oldHash);
  const {token}=await issue();assert.equal((await redeem(token)).status,200);
  assert.equal(await createSession(db,'student',request({}),oldHash),null);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE user_id='student'").first()).n,0);
  const current=await db.prepare("SELECT password_hash FROM members WHERE id='student'").first();
  assert.match(await createSession(db,'student',request({}),current.password_hash),/^class_session=[a-f0-9]{64};/);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE user_id='student'").first()).n,1);
});
