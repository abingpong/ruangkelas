import test from 'node:test';
import assert from 'node:assert/strict';

test('evidence bounds count unique files across multipage PDFs and reject corrupt selection metadata',async()=>{
  const {validateEvidenceSelection}=await import('../lib/skem-model.ts');
  const pages=Array.from({length:20},()=>({sourceId:'same-pdf',sourceSize:1000}));
  assert.doesNotThrow(()=>validateEvidenceSelection([{name:'scan.png',size:100}],pages));
  assert.throws(()=>validateEvidenceSelection([{name:'scan.png',size:11*1024*1024}],[]),/10 MB/);
  assert.throws(()=>validateEvidenceSelection([{name:'scan.svg',size:10}],[]),/PNG, JPG, atau PDF/);
  assert.throws(()=>validateEvidenceSelection([{name:'scan.png',size:0}],[]),/kosong/);
  assert.throws(()=>validateEvidenceSelection(Array.from({length:11},()=>({name:'scan.png',size:10})),[]),/10 file/);
  assert.throws(()=>validateEvidenceSelection([{name:'scan.png',size:10*1024*1024}],Array.from({length:4},(_,i)=>({sourceId:String(i),sourceSize:10*1024*1024}))),/40 MB/);
});

test('image header dimensions are checked before decoding large PNG or JPEG input',async()=>{
  const {imageDimensions}=await import('../lib/skem-image.ts');
  const {makePng}=await import('./helpers/png.mjs');
  assert.deepEqual(imageDimensions(makePng()),{width:32,height:16,mime:'image/png'});
  assert.throws(()=>imageDimensions(makePng({width:5000,height:2})),/4096/);
  assert.throws(()=>imageDimensions(new TextEncoder().encode('fake.jpg')),/gambar/i);
});
