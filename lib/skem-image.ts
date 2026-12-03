export function imageDimensions(bytes:Uint8Array):{width:number;height:number;mime:"image/png"|"image/jpeg"} {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const checked=(width:number,height:number,mime:"image/png"|"image/jpeg")=>{
    if(!width||!height||width>4096||height>4096)throw Error("Gambar maksimal 4096 piksel per sisi. Perkecil gambar lalu pilih ulang.");
    return {width,height,mime};
  };
  if(bytes.length>=33&&[137,80,78,71,13,10,26,10].every((byte,i)=>bytes[i]===byte))return checked(view.getUint32(16),view.getUint32(20),"image/png");
  if(bytes[0]===255&&bytes[1]===216){
    let at=2;
    while(at+4<bytes.length){
      if(bytes[at++]!==255)break;
      while(bytes[at]===255)at++;
      const marker=bytes[at++];
      if(marker===0xd9||marker===0xda)break;
      if(marker===1||marker>=0xd0&&marker<=0xd7)continue;
      if(at+2>bytes.length)break;
      const length=view.getUint16(at);if(length<2||at+length>bytes.length)break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=7)return checked(view.getUint16(at+5),view.getUint16(at+3),"image/jpeg");
      at+=length;
    }
  }
  throw Error("File gambar tidak valid. Gunakan PNG atau JPG asli.");
}
