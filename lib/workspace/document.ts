import {Unzip,UnzipInflate} from "fflate";

export function wordText(data:Uint8Array) {
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let xml="",size=0,complete=false;
  const archive=new Unzip(entry=>{
    if(entry.name!=="word/document.xml" || complete) return;
    entry.ondata=(error,chunk,last)=>{
      if(error) throw error;
      size+=chunk.length;
      if(size>2_000_000) throw Error("Word document is too large. Export a shorter section.");
      xml+=decoder.decode(chunk,{stream:!last});
      complete=last;
    };
    entry.start();
  });
  archive.register(UnzipInflate);
  for(let pos=0;pos<data.length;pos+=4096) archive.push(data.subarray(pos,pos+4096),pos+4096>=data.length);
  if(!complete || /<!DOCTYPE/i.test(xml)) throw Error("Cannot read this Word file. Try exporting as PDF.");
  const doc=new DOMParser().parseFromString(xml,"application/xml");
  if(doc.querySelector("parsererror")) throw Error("Invalid Word document.");
  return Array.from(doc.getElementsByTagNameNS("*","p"),p=>
    Array.from(p.getElementsByTagNameNS("*","t"),t=>t.textContent).join("")).join("\n");
}
