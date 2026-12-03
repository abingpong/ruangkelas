import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import {makePng} from './helpers/png.mjs';

test('blank attachment pages can receive uploads without duplicating the first template page',async()=>{
  const {newBlankEvidencePage,mergeEvidencePages,validateEvidenceSelection}=await import('../lib/skem-model.ts');
  const first=newBlankEvidencePage(),second=newBlankEvidencePage();
  assert.ok(first.blank);assert.notEqual(first.id,second.id);
  assert.doesNotThrow(()=>validateEvidenceSelection([{name:'bukti.png',size:100}],Array.from({length:20},()=>newBlankEvidencePage())));
  const uploaded={...first,id:'uploaded',blank:false,sourceId:'file-one',sourceSize:100,sourceName:'Bukti.png'};
  const pages=mergeEvidencePages([first,second],[uploaded],second.id);
  assert.equal(pages.length,2);assert.ok(pages[0].blank);assert.equal(pages[1].id,'uploaded');
  assert.equal(mergeEvidencePages([uploaded],[{...uploaded,id:'next'}]).length,2);
  assert.throws(()=>mergeEvidencePages(Array.from({length:20},(_,i)=>({...uploaded,id:String(i)})),[{...uploaded,id:'extra'}]),/20 halaman/);
});

test('PDF export repeats the original attachment template for empty and filled pages',async()=>{
  const {newBlankEvidencePage,newSkemData}=await import('../lib/skem-model.ts');
  const {createSkemPdf}=await import('../lib/skem-pdf.ts');
  const template=new Uint8Array(await readFile('public/skem/formulir.pdf'));
  const blank=newBlankEvidencePage(),image={...newBlankEvidencePage(),blank:false,bytes:new Uint8Array(makePng()),width:32,height:16};
  const pdf=await PDFDocument.load(await createSkemPdf(template,newSkemData({name:'Uji',nrp:'123'},'Anom'),null,[blank,image,newBlankEvidencePage()],'2026-11-06'));
  assert.equal(pdf.getPageCount(),4);
  for(const page of pdf.getPages())assert.ok(Math.abs(page.getHeight()-841.8)<.1);
});
