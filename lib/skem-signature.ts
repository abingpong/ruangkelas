export const MAX_SIGNATURE_BYTES=256*1024;
const PNG_HEADER=[137,80,78,71,13,10,26,10];
function pngError():never{throw Error("PNG tanda tangan tidak valid. Unggah ulang PNG transparan yang asli.");}
function crc32(bytes:Uint8Array){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function paeth(a:number,b:number,c:number){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}

/** Canvas-normalized RGBA PNG only; bound decompression before examining transparency. */
export async function validateSignaturePng(bytes:Uint8Array):Promise<{width:number;height:number}> {
  if(bytes.length>MAX_SIGNATURE_BYTES)throw Error("PNG tanda tangan maksimal 256 KB setelah disesuaikan.");
  if(bytes.length<45||PNG_HEADER.some((byte,i)=>bytes[i]!==byte))pngError();
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),compressed:Uint8Array[]=[];
  let at=8,width=0,height=0,ended=false,sawData=false;
  while(at<bytes.length){
    if(at+12>bytes.length)pngError();
    const length=view.getUint32(at);if(length>bytes.length-at-12)pngError();
    const type=String.fromCharCode(...bytes.subarray(at+4,at+8)),data=bytes.subarray(at+8,at+8+length);
    if(crc32(bytes.subarray(at+4,at+8+length))!==view.getUint32(at+8+length))pngError();
    if(at===8&&type!=="IHDR")pngError();
    if(type==="IHDR"){
      if(at!==8||length!==13)pngError();
      width=view.getUint32(at+8);height=view.getUint32(at+12);
      if(width<1||height<1||width>1200||height>1200)throw Error("Dimensi PNG tanda tangan maksimal 1200 piksel per sisi.");
      if(data[8]!==8||data[9]!==6||data[10]||data[11]||data[12])throw Error("Gunakan PNG transparan RGBA. Pilih ulang file melalui editor tanda tangan.");
    }else if(type==="IDAT"){compressed.push(data);sawData=true;}
    else if(type==="IEND"){if(length||!sawData||at+12!==bytes.length)pngError();ended=true;break;}
    else if(type==="acTL"||type==="fcTL"||type==="fdAT"||type[0]===type[0].toUpperCase()&&type!=="PLTE")pngError();
    at+=length+12;
  }
  if(!ended)pngError();
  const packed=new Uint8Array(compressed.reduce((sum,item)=>sum+item.length,0));let position=0;
  for(const part of compressed){packed.set(part,position);position+=part.length;}
  const rowBytes=width*4,expected=(rowBytes+1)*height,raw=new Uint8Array(expected);
  try{
    const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();let offset=0;
    try{while(true){const {value,done}=await reader.read();if(done)break;if(offset+value.length>expected)pngError();raw.set(value,offset);offset+=value.length;}}finally{await reader.cancel().catch(()=>{});}
    if(offset!==expected)pngError();
  }catch{pngError();}
  let previous=new Uint8Array(rowBytes),transparent=false,ink=false;
  for(let y=0;y<height;y++){
    const offset=y*(rowBytes+1),filter=raw[offset],row=raw.slice(offset+1,offset+1+rowBytes);
    if(filter>4)pngError();
    for(let x=0;x<rowBytes;x++){
      const left=x>=4?row[x-4]:0,up=previous[x],upperLeft=x>=4?previous[x-4]:0;
      row[x]=(row[x]+(filter===1?left:filter===2?up:filter===3?Math.floor((left+up)/2):filter===4?paeth(left,up,upperLeft):0))&255;
      if(x%4===3){if(row[x]<255)transparent=true;if(row[x]>0)ink=true;}
    }
    previous=row;
  }
  if(!ink)throw Error("Tanda tangan kosong. Pilih PNG yang berisi tanda tangan.");
  if(!transparent)throw Error("Tanda tangan harus berlatar transparan. Gunakan PNG transparan, bukan foto berlatar putih.");
  return {width,height};
}

export async function boundedBody(request:Request,limit:number):Promise<Uint8Array> {
  if(Number(request.headers.get("Content-Length"))>limit)throw Error("PAYLOAD_TOO_LARGE");
  if(!request.body)return new Uint8Array();
  const reader=request.body.getReader(),parts:Uint8Array[]=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error("PAYLOAD_TOO_LARGE");parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const result=new Uint8Array(size);let offset=0;for(const part of parts){result.set(part,offset);offset+=part.length;}return result;
}
