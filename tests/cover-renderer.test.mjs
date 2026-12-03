import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {drawCover} from '../lib/cover-renderer.ts';

const template=await loadImage('public/cover-templates/group.png');
const base={mode:'group',title:'Praktikum 9\nStandart ACL',className:'D4 Teknik Komputer C',course:'Praktikum Jaringan Komputer',lecturer:'Maretha Ruswiansari, S.ST., M.T.',assistant:'-',day:'Senin',date:'2026-11-09',groupName:'Kelompok 1'};

// Record real canvas drawing positions to catch column collisions and overflow.
function render(data){
  const canvas=createCanvas(1414,2000),context=canvas.getContext('2d'),text=[];
  const recorded=new Proxy(context,{
    get(target,key){
      if(key==='fillText')return (value,x,y)=>{text.push({value,x,y,width:target.measureText(value).width,size:parseFloat(target.font.match(/([\d.]+)px/)[1])});target.fillText(value,x,y);};
      const value=target[key];return typeof value==='function'?value.bind(target):value;
    },
    set(target,key,value){target[key]=value;return true;}
  });
  drawCover({set width(value){canvas.width=value;},set height(value){canvas.height=value;},getContext:()=>recorded},template,data);
  return text;
}

for(const count of [2,4,10])test(`group cover aligns separate name and NRP columns for ${count} members`,()=>{
  const students=Array.from({length:count},(_,i)=>({name:i===0?'Muhammad Nabil Syah Putra':'Anggota Kelompok '+(i+1),nrp:String(3225600080+i)}));
  const text=render({...base,students});
  assert.equal(text.filter(t=>t.value==='Nama').length,1);
  const rows=students.map(student=>{
    const name=text.find(t=>t.value===student.name),nrp=text.find(t=>t.value===student.nrp);
    assert.ok(name,`name is a separate column: ${student.name}`);
    assert.ok(nrp,`NRP is a separate column: ${student.nrp}`);
    assert.equal(name.y,nrp.y);
    assert.ok(name.x+name.width<nrp.x);
    assert.ok(text.some(t=>t.value===':'&&t.y===name.y));
    return nrp;
  });
  assert.equal(new Set(rows.map(t=>t.x)).size,1,'all NRP values align');
  for(const item of text.filter(t=>t.y>=1310)){
    assert.ok(item.x>=300&&item.x+item.width<=1106,'text stays inside the box horizontally');
    assert.ok(item.y+item.size<=1725,'text stays inside the box vertically');
  }
});

test('long group names wrap before the NRP column and following rows',()=>{
  const students=[{name:'Nama Mahasiswa Dengan Nama Sangat Panjang Yang Harus Berlanjut Ke Baris Berikutnya',nrp:'3225600080'},{name:'Anggota Kedua',nrp:'3225600081'}];
  const text=render({...base,students}),nrp=text.find(t=>t.value==='3225600080'),next=text.find(t=>t.value==='Anggota Kedua');
  assert.ok(nrp,'NRP remains separately readable');
  const nameLines=text.filter(t=>t.x>300&&t.x<nrp.x&&t.value!==':'&&t.value!=='/'&&t.y>=nrp.y&&t.y<next.y);
  assert.ok(nameLines.length>1);
  assert.equal(nameLines.map(t=>t.value).join(' '),students[0].name);
  assert.ok(nameLines.every(t=>t.x+t.width<nrp.x));
});
