export const SKEM_MONITOR_SOURCE="https://pens.id/skem-monitor";
export const SKEM_CREDIT_TARGET=3;
export const SKEM_MONITOR_ENDPOINT="https://datastudio.google.com/batchedDataV2?appVersion=20261113_0003";
const fields=[['qt_3hf2tsz13d','_2059094262_'],['qt_4hf2tsz13d','_59124092_'],['qt_7hf2tsz13d','_351720464_'],['qt_29f2tsz13d','_n862637285_'],['qt_39f2tsz13d','_n1356628709_'],['qt_69f2tsz13d','_1208573672_'],['qt_l2qjrx714d','_n915106944_']];

// The public report has no documented API; keep its field mapping here.
export function monitorQuery(nrp:string,startRow=1){
  if(!/^\d{10}$/.test(nrp))throw Error("NRP akun tidak valid.");
  const queryFields=fields.map(([name,sourceFieldName])=>({name,datasetNs:"d0",tableNs:"t0",dataTransformation:{sourceFieldName,...(sourceFieldName==="_1208573672_"?{aggregation:0}:{})}}));
  const subset={dataSubsetNs:{datasetNs:"d0",tableNs:"t0",contextNs:"c0"},version:3};
  const filterExpression=(name:string,sourceFieldName:string,include:boolean,filterConditionType:string,values:object)=>({include,conceptType:0,concept:{ns:"t0",name},filterConditionType,...values,queryTimeTransformation:{dataTransformation:{sourceFieldName}}});
  const filter=(...args:Parameters<typeof filterExpression>)=>({...subset,filterDefinition:{filterExpression:filterExpression(...args)}});
  const baseFilters=[
    filter("qt_dxdrq8c24d","_1782159366_",true,"NU",{stringValues:["Tidak"],numberValues:[]}),
    filter("qt_u9xu5cf7xd","_2059094262_",false,"NU",{stringValues:["20251117170000"],numberValues:[]}),
  ];
  const nrpFilter=filter("qt_kli2tsz13d","_77580_",true,"EQ",{numberValues:[Number(nrp)]});
  const reportContext={reportId:"46a9b1ac-1c35-4cfb-9404-a90fddbb1059",pageId:"p_karkepf7xd",mode:1,actionId:"crossFilters"};
  const dateRange={datasetNs:"d0",tableNs:"t0",dataTransformation:{sourceFieldName:"_2059094262_",transformationConfig:{transformationType:5}}};
  const datasetSpec={dataset:[{datasourceId:"250a5f99-7b2b-40a3-aae1-9ec957ade9e1",revisionNumber:0,parameterOverrides:[]}],relatedDimensionMask:{addDisplay:false,addUniqueId:false,addLatLong:false},dsFilterOverrides:[],features:[],dateRanges:[],contextNsCount:1,calculatedField:[],needGeocoding:false,geoFieldMask:[],multipleGeocodeFields:[],timezone:"Asia/Jakarta"};
  const history={
    requestContext:{reportContext:{...reportContext,componentId:"cd-qiqkepf7xd",displayType:"simple-table"},requestMode:0},
    datasetSpec:{...datasetSpec,queryFields,sortData:[{sortColumn:queryFields[0],sortDir:1}],includeRowsCount:true,paginateInfo:{startRow,rowsCount:100},filters:[...baseFilters,nrpFilter],dateRangeDimensions:[{...dateRange,name:"qt_rth2tsz13d"}]},
    role:"main",
  };
  // Match the official credit scorecard's SUM and validation filters.
  const validationFilter={...subset,filterDefinition:{or:{filterDefinitions:[
    {filterExpression:filterExpression("qt_cku3m4qf1d","_n1356628709_",false,"EQ",{stringValues:["Ditolak"],numberValues:[]})},
    {filterExpression:filterExpression("qt_mdm4m4qf1d","_n1356628709_",false,"EQ",{stringValues:["Menunggu"],numberValues:[]})},
  ]}}};
  const scorecardNrpFilter={...nrpFilter,isCanvasFilter:true,filterDefinition:{filterExpression:{
    ...nrpFilter.filterDefinition.filterExpression,
    queryTimeTransformation:{dataTransformation:{sourceFieldName:"_77580_",aggregation:0},displayTransformation:{displayFormat:"####"}},
  }}};
  const summary={
    requestContext:{reportContext:{...reportContext,componentId:"cd-5g0hl6f7xd",displayType:"kpi-metric"},requestMode:0},
    datasetSpec:{...datasetSpec,queryFields:[{name:"qt_cd02tsz13d",datasetNs:"d0",tableNs:"t0",dataTransformation:{sourceFieldName:"_1208573672_",aggregation:6}}],sortData:[],includeRowsCount:false,filters:[...baseFilters,validationFilter,scorecardNrpFilter],dateRangeDimensions:[{...dateRange,name:"qt_zw12tsz13d"}]},
    role:"main",
  };
  return {dataRequest:[history,summary]};
}

export function parseMonitorResponse(text:string){
  const payload=JSON.parse(text.replace(/^\)\]\}'\s*/,""));
  const result=payload.dataResponse?.[0];
  const table=result?.dataSubset?.[0]?.dataset?.tableDataset;
  if(!table||!Number.isInteger(table.size)||!Array.isArray(table.column))throw Error("Data laporan SKEM tidak dapat dibaca. Coba lagi nanti.");
  type Column={nullIndex?:number[];stringColumn?:{values:string[]};doubleColumn?:{values:number[]};int64Column?:{values:string[]};datetimeColumn?:{values:string[]}};
  const rows:string[][]=Array.from({length:table.size},(_,row)=>table.column.map((column:Column)=>{
    const nulls:number[]=column.nullIndex||[];
    if(nulls.includes(row))return "";
    const values=column.stringColumn?.values??column.doubleColumn?.values??column.int64Column?.values??column.datetimeColumn?.values??[];
    const index=values.length===table.size?row:row-nulls.filter(index=>index<row).length;
    return String(values[index]??"");
  }));
  return {rows,total:Number(table.totalCount??table.size),updatedAt:result.dataTimestamp?new Date(Number(result.dataTimestamp)).toISOString():null};
}

export function parseMonitorCredits(text:string):number{
  const payload=JSON.parse(text.replace(/^\)\]\}'\s*/,""));
  const table=payload.dataResponse?.[1]?.dataSubset?.[0]?.dataset?.tableDataset;
  if(!table||![0,1].includes(table.size)||!Array.isArray(table.column))throw Error("Total kredit SKEM belum tersedia.");
  if(table.size===0)return 0;
  const column=table.column[0];
  if(column?.nullIndex?.includes(0))return 0;
  const raw=column?.doubleColumn?.values?.[0]??column?.int64Column?.values?.[0];
  const credits=raw===undefined?NaN:Number(raw);
  if(!Number.isFinite(credits)||credits<0)throw Error("Total kredit SKEM tidak valid.");
  return credits;
}

export function monitorProgress(credits:number){
  return {ratio:Math.min(credits/SKEM_CREDIT_TARGET,1),remaining:Math.max(0,Math.round((SKEM_CREDIT_TARGET-credits)*100)/100),level:credits===0?"Belum ada kredit":credits<SKEM_CREDIT_TARGET?"Menuju target":"Target tercapai"};
}
