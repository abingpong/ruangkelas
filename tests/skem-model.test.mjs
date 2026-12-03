import test from 'node:test';
import assert from 'node:assert/strict';

test('WIB date rolls over independently of host timezone', async () => {
  const {jakartaDate, formatSkemDate} = await import('../lib/skem-model.ts');
  assert.equal(jakartaDate(new Date('2026-12-31T17:01:00Z')), '2027-01-01');
  assert.equal(formatSkemDate('2026-11-06'), '6 November 2026');
  assert.throws(() => formatSkemDate('2026-02-30'), /tanggal/i);
});

test('defaults match the approved identity and Anom lecturer entry', async () => {
  const {newSkemData} = await import('../lib/skem-model.ts');
  const data = newSkemData({name:'Mahasiswa Uji',nrp:'123'}, 'Pak Anom, Ph.D.');
  assert.equal(data.program, 'D4 Teknik Komputer');
  assert.equal(data.department, 'Departemen Teknik Informatika dan Komputer');
  assert.equal(data.verifierName, 'Pak Anom, Ph.D.');
  assert.equal(data.verifierRole, 'Dosen Wali');
  assert.equal(data.studentName, 'Mahasiswa Uji');
});

test('fit and manual placement preserve aspect and stay inside the safe area', async () => {
  const {fitPlacement,clampPlacement,EVIDENCE_AREA} = await import('../lib/skem-model.ts');
  const fitted = fitPlacement(1200,600,EVIDENCE_AREA);
  assert.equal(fitted.width/fitted.height, 2);
  const adjusted=clampPlacement({...fitted,x:-500,y:9999,width:5000,height:2500},EVIDENCE_AREA);
  assert.equal(adjusted.width/adjusted.height, 2);
  assert.ok(adjusted.x>=EVIDENCE_AREA.x && adjusted.y>=EVIDENCE_AREA.y);
  assert.ok(adjusted.x+adjusted.width<=EVIDENCE_AREA.x+EVIDENCE_AREA.width+.001);
  assert.ok(adjusted.y+adjusted.height<=EVIDENCE_AREA.y+EVIDENCE_AREA.height+.001);
  assert.throws(()=>fitPlacement(0,20,EVIDENCE_AREA),/ukuran/i);
  assert.throws(()=>clampPlacement({...fitted,x:NaN},EVIDENCE_AREA),/posisi/i);
});

test('validate real date ranges and missing fields without blocking transition activities', async () => {
  const {newSkemData,validateSkemData,activityAgeNote} = await import('../lib/skem-model.ts');
  const data={...newSkemData({name:'Uji',nrp:'123'},'Anom'),activity:'Kegiatan',startDate:'2026-11-06',location:'PENS',organizer:'PENS',evidenceType:'Sertifikat'};
  assert.equal(validateSkemData(data,'2026-11-06'), '');
  assert.match(validateSkemData({...data,endDate:'2026-11-05'},'2026-11-06'),/akhir/i);
  assert.match(validateSkemData({...data,startDate:'2026-11-07'},'2026-11-06'),/belum/i);
  assert.match(validateSkemData({...data,activity:' '},'2026-11-06'),/nama kegiatan/i);
  assert.equal(validateSkemData({...data,startDate:'2025-01-01'},'2026-11-06'), '');
  assert.match(activityAgeNote('2025-01-01','2026-11-06'),/peralihan/i);
});

test('free rotation fits diagonal bounds and keeps the image inside the page', async () => {
  const {fitPlacement,clampPlacement} = await import('../lib/skem-model.ts');
  const area={x:0,y:0,width:300,height:300};
  const diagonal=fitPlacement(200,100,area,45);
  assert.ok(Math.abs(diagonal.width-300)<.001);
  assert.ok(Math.abs(diagonal.height-300)<.001);
  assert.doesNotThrow(()=>clampPlacement(diagonal,area));
  assert.throws(()=>fitPlacement(200,100,area,Infinity),/rotasi/i);
  assert.throws(()=>clampPlacement({...diagonal,rotation:NaN},area),/posisi/i);
});

test('rotating a manually placed image keeps its center and scale when there is room', async () => {
  const {rotatePlacement} = await import('../lib/skem-model.ts');
  const area={x:0,y:0,width:500,height:500};
  const rotated=rotatePlacement({x:100,y:150,width:200,height:100,rotation:0},200,100,area,90);
  for(const [key,value] of Object.entries({x:150,y:100,width:100,height:200,rotation:90}))assert.ok(Math.abs(rotated[key]-value)<.001,key);
});
