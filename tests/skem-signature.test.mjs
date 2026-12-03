import test from 'node:test';
import assert from 'node:assert/strict';
import {makePng} from './helpers/png.mjs';

test('only bounded, real transparent nonblank PNG signatures are accepted',async()=>{
  const {validateSignaturePng}=await import('../lib/skem-signature.ts');
  assert.deepEqual(await validateSignaturePng(makePng()),{width:32,height:16});
  await assert.rejects(()=>validateSignaturePng(makePng({opaque:true})),/transparan/i);
  await assert.rejects(()=>validateSignaturePng(makePng({blank:true})),/kosong/i);
  await assert.rejects(()=>validateSignaturePng(makePng({width:1201})),/ukuran|dimensi/i);
  await assert.rejects(()=>validateSignaturePng(Buffer.alloc(262145)),/256/i);
  const corrupt=makePng();corrupt[corrupt.length-1]^=1;
  await assert.rejects(()=>validateSignaturePng(corrupt),/PNG/i);
  await assert.rejects(()=>validateSignaturePng(makePng({filter:5})),/PNG/i);
  await assert.rejects(()=>validateSignaturePng(Buffer.from('not PNG')),/PNG/i);
});

test('signature API binds reads, replaces and deletes to the session owner and keeps old data on invalid upload',async()=>{
  const {signatureResponse}=await import('../lib/skem-signature-service.ts');
  const rows=new Map(),sqlCalls=[];
  const db={prepare(sql){return {bind(...args){sqlCalls.push({sql,args});return {first:async()=>rows.has(args[0])?{png_base64:rows.get(args[0])}:null,run:async()=>{if(sql.startsWith('INSERT'))rows.set(args[0],args[1]);else if(sql.startsWith('DELETE'))rows.delete(args[0]);return {success:true};}};}};}};
  const context=(userId='A')=>({user:{userId,mustChangePassword:0},db,trusted:true,allowMutation:async()=>true});
  const put=(body=makePng())=>new Request('http://localhost/api/skem/signature?userId=B',{method:'PUT',headers:{'Content-Type':'image/png'},body});
  assert.equal((await signatureResponse(put(),context())).status,200);
  const previous=rows.get('A');assert.ok(previous);assert.equal(rows.has('B'),false);
  let result=await signatureResponse(new Request('http://localhost/api/skem/signature?userId=A'),context('B'));
  assert.equal((await result.json()).signature,null);
  assert.equal((await signatureResponse(put(Buffer.from('invalid')),context())).status,400);
  assert.equal(rows.get('A'),previous);
  assert.equal((await signatureResponse(put(),{...context(),trusted:false})).status,403);
  assert.equal((await signatureResponse(put(),{...context(),user:null})).status,401);
  assert.equal((await signatureResponse(put(),{...context(),user:{userId:'A',mustChangePassword:1}})).status,403);
  assert.equal((await signatureResponse(put(),{...context(),allowMutation:async()=>false})).status,429);
  result=await signatureResponse(new Request('http://localhost/api/skem/signature'),context());
  assert.match(result.headers.get('Cache-Control'),/private.*no-store/);
  assert.match((await result.json()).signature,/^data:image\/png;base64,/);
  assert.equal((await signatureResponse(new Request('http://localhost/api/skem/signature?userId=A',{method:'DELETE'}),context('B'))).status,200);
  assert.equal(rows.get('A'),previous);
  await signatureResponse(new Request('http://localhost/api/skem/signature',{method:'DELETE'}),context());
  assert.equal(rows.has('A'),false);
  assert.ok(sqlCalls.every(call=>call.args[0]==='A'||call.args[0]==='B'));
});

test('signature upload rejects oversized streaming bodies before storing',async()=>{
  const {signatureResponse}=await import('../lib/skem-signature-service.ts');
  const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(200000));controller.enqueue(new Uint8Array(100000));controller.close();}});
  const request=new Request('http://localhost/api/skem/signature',{method:'PUT',headers:{'Content-Type':'image/png'},body:stream,duplex:'half'});
  const response=await signatureResponse(request,{user:{userId:'A',mustChangePassword:0},db:{prepare(){throw Error('must not store');}},trusted:true,allowMutation:async()=>true});
  assert.equal(response.status,413);
});
