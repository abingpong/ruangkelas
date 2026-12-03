import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {PDFDocument,decodePDFRawStream} from 'pdf-lib';
import {makePng} from './helpers/png.mjs';
import {newSkemData,fitPlacement,EVIDENCE_AREA,SIGNATURE_DEFAULT_AREA} from '../lib/skem-model.ts';

test('fill the original template, preserve page geometry, repeat evidence pages and reject overflowing text',async()=>{
  const {createSkemPdf}=await import('../lib/skem-pdf.ts');
  const template=new Uint8Array(await readFile('public/skem/formulir.pdf'));
  const png=new Uint8Array(makePng());
  const data={...newSkemData({name:'Mahasiswa Pengujian Panjang',nrp:'3124600000'},'Adnan Rachmat Anom Besari, S.ST., M.Sc., Ph.D.'),activity:'Seminar Pengembangan Teknologi Komputer dan Sistem Tertanam',startDate:'2026-11-01',endDate:'2026-11-02',location:'Politeknik Elektronika Negeri Surabaya',organizer:'Politeknik Elektronika Negeri Surabaya'};
  const signature={bytes:png,width:32,height:16,placement:fitPlacement(32,16,SIGNATURE_DEFAULT_AREA)};
  const evidence=[0,1,2,3].map((n)=>({id:String(n),sourceId:'one',sourceName:'Bukti uji.png',sourceSize:png.length,pageNumber:n+1,bytes:png,mime:'image/png',width:32,height:16,placement:fitPlacement(32,16,EVIDENCE_AREA,[0,90,180,270][n])}));
  const bytes=await createSkemPdf(template,data,signature,evidence,'2026-11-06');
  const pdf=await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(),5);
  for(const page of pdf.getPages()){assert.ok(Math.abs(page.getWidth()-595.4)<.1);assert.ok(Math.abs(page.getHeight()-841.8)<.1);}
  assert.ok(pdf.getPage(0).node.Resources().has(pdf.context.obj('XObject')),'original logo/images retained');
  await assert.rejects(()=>createSkemPdf(template,{...data,activity:'Tidak muat '.repeat(150)},signature,evidence,'2026-11-06'),/panjang|muat/i);
  await mkdir('.sites-runtime/skem-tests',{recursive:true});
  await writeFile('.sites-runtime/skem-tests/sample.pdf',bytes);
  await writeFile('.sites-runtime/skem-tests/signature.png',png);
});

test('exported rotated image corners match preview bounds in every quadrant',async()=>{
  const {createSkemPdf}=await import('../lib/skem-pdf.ts');
  const template=new Uint8Array(await readFile('public/skem/formulir.pdf')),png=new Uint8Array(makePng());
  for(const rotation of [0,45,90,135,180,225,270,315]){
    const diagonal=rotation%90!==0,turned=rotation===90||rotation===270;
    const placement={x:100,y:200,width:diagonal?300:turned?100:200,height:diagonal?300:turned?200:100,rotation};
    const item={id:'one',sourceId:'one',sourceName:'evidence.png',sourceSize:png.length,pageNumber:1,bytes:png,mime:'image/png',width:32,height:16,placement};
    const doc=await PDFDocument.load(await createSkemPdf(template,newSkemData({name:'Uji',nrp:'123'},'Anom'),null,[item],'2026-11-09'));
    const contents=doc.getPage(1).node.Contents();let stream='';
    for(let i=0;i<contents.size();i++){
      const text=new TextDecoder().decode(decodePDFRawStream(doc.context.lookup(contents.get(i))).decode());
      if(text.includes('/Image-'))stream=text;
    }
    assert.ok(stream,'image drawing commands present');
    let matrix=[1,0,0,1,0,0];
    for(const match of stream.split(' Do')[0].matchAll(/([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) cm/g)){
      const [a,b,c,d,e,f]=matrix,[g,h,i,j,k,l]=match.slice(1).map(Number);
      matrix=[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];
    }
    const [a,b,c,d,e,f]=matrix,xs=[e,e+a,e+c,e+a+c],ys=[f,f+b,f+d,f+b+d];
    assert.ok(Math.abs(Math.min(...xs)-100)<.001,`left at ${rotation}`);
    assert.ok(Math.abs(Math.max(...xs)-(100+placement.width))<.001,`right at ${rotation}`);
    assert.ok(Math.abs(Math.min(...ys)-(841.8-200-placement.height))<.001,`bottom at ${rotation}`);
    assert.ok(Math.abs(Math.max(...ys)-641.8)<.001,`top at ${rotation}`);
  }
});
