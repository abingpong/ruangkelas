import test from 'node:test';
import assert from 'node:assert/strict';

test('credit summary uses the official PENS total and is independent of history pagination', async()=>{
  const {monitorQuery}=await import('../lib/skem-monitor.ts');
  const first=monitorQuery('3125600001',1).dataRequest;
  const later=monitorQuery('3125600001',101).dataRequest;
  assert.equal(first.length,2);
  const summary=first[1].datasetSpec;
  assert.equal(summary.queryFields.length,1);
  assert.equal(summary.queryFields[0].dataTransformation.sourceFieldName,'_1208573672_');
  assert.equal(first[1].requestContext.reportContext.componentId,'cd-5g0hl6f7xd');
  assert.equal(first[1].requestContext.reportContext.displayType,'kpi-metric');
  assert.equal(summary.queryFields[0].dataTransformation.aggregation,6);
  assert.equal(first[0].datasetSpec.queryFields[5].dataTransformation.aggregation,0);
  assert.deepEqual(summary.filters.slice(0,2),first[0].datasetSpec.filters.slice(0,2));
  const validation=summary.filters[2].filterDefinition.or.filterDefinitions.map(filter=>filter.filterExpression);
  assert.deepEqual(validation.map(filter=>[filter.include,filter.stringValues[0]]),[[false,'Ditolak'],[false,'Menunggu']]);
  assert.deepEqual(summary.filters.at(-1).filterDefinition.filterExpression.numberValues,[3125600001]);
  assert.deepEqual(summary,later[1].datasetSpec);
  assert.equal(summary.paginateInfo,undefined);
});

test('credit summary handles zero and decimals without treating upstream failures as zero',async()=>{
  const {parseMonitorCredits}=await import('../lib/skem-monitor.ts');
  const wrap=table=>JSON.stringify({dataResponse:[{}, {dataSubset:[{dataset:{tableDataset:table}}]}]});
  assert.equal(parseMonitorCredits(wrap({size:1,column:[{doubleColumn:{values:[3.25]}}]})),3.25);
  assert.equal(parseMonitorCredits(wrap({size:1,column:[{nullIndex:[0]}]})),0);
  assert.equal(parseMonitorCredits(wrap({size:0,column:[]})),0);
  assert.throws(()=>parseMonitorCredits('{}'));
  assert.throws(()=>parseMonitorCredits(wrap({size:1,column:[{stringColumn:{values:['bad']}}]})));
  assert.throws(()=>parseMonitorCredits(wrap({size:1,column:[{doubleColumn:{values:[-1]}}]})));
});

test('credit progress stays accurate below, at and above the three-credit target',async()=>{
  const {monitorProgress}=await import('../lib/skem-monitor.ts');
  assert.deepEqual(monitorProgress(0),{ratio:0,remaining:3,level:'Belum ada kredit'});
  assert.deepEqual(monitorProgress(1.5),{ratio:.5,remaining:1.5,level:'Menuju target'});
  assert.deepEqual(monitorProgress(2.6),{ratio:2.6/3,remaining:.4,level:'Menuju target'});
  assert.deepEqual(monitorProgress(2.99),{ratio:2.99/3,remaining:.01,level:'Menuju target'});
  assert.deepEqual(monitorProgress(3),{ratio:1,remaining:0,level:'Target tercapai'});
  assert.deepEqual(monitorProgress(9),{ratio:1,remaining:0,level:'Target tercapai'});
});

test('monitor query always filters by the account NRP and paginates', async () => {
  const {monitorQuery}=await import('../lib/skem-monitor.ts');
  const query=monitorQuery('3125600001',101).dataRequest[0].datasetSpec;
  const filter=query.filters.at(-1).filterDefinition.filterExpression;
  assert.equal(filter.filterConditionType,'EQ');
  assert.deepEqual(filter.numberValues,[3125600001]);
  assert.equal(query.paginateInfo.startRow,101);
  assert.throws(()=>monitorQuery(''),/NRP/);
  assert.throws(()=>monitorQuery('123 OR 1=1'),/NRP/);
});

test('monitor parser distinguishes empty results from upstream errors', async () => {
  const {parseMonitorResponse}=await import('../lib/skem-monitor.ts');
  const wrap=table=>")]}'\n"+JSON.stringify({dataResponse:[{dataSubset:[{dataset:{tableDataset:table}}]}]});
  assert.deepEqual(parseMonitorResponse(wrap({totalCount:0,size:0,column:[]})).rows,[]);
  const parsed=parseMonitorResponse(wrap({totalCount:2,size:2,column:[{datetimeColumn:{values:['2026-11-06T10:00:00','2026-11-05T10:00:00']}},{nullIndex:[0],stringColumn:{values:['Seminar']}},{doubleColumn:{values:[0,1.5]}}]}));
  assert.deepEqual(parsed.rows,[['2026-11-06T10:00:00','', '0'],['2026-11-05T10:00:00','Seminar','1.5']]);
  assert.throws(()=>parseMonitorResponse('{}'),/laporan/i);
  assert.throws(()=>parseMonitorResponse('<html>Error</html>'));
});
