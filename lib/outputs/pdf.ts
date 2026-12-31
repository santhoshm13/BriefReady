import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { Review } from "../rules";
import { labels } from "../rules/questions";
import { display } from "./index";

const accent = "#5941CD";
const ink = "#19223B";

export function briefDocument(review:Review, title:string):TDocumentDefinitions {
  const heading = (text:string):Content => ({
    text, fontSize:15, bold:true, color:accent, margin:[0,15,0,6], headlineLevel:1,
  });
  const content:Content[]=[
    {text:title || "Project brief",fontSize:24,bold:true,margin:[0,0,0,5]},
    {text:review.readiness.readyToQuote ? "Scope ready for an estimate" : "Draft • Review outstanding details before quoting",
      color:review.readiness.readyToQuote?"#12664D":"#985313",fontSize:11},
    heading("Project scope"),
  ];
  for(const d of review.dimensions){
    const lines:Content[] = d.agreed.map(f=>({text:display(f)}));
    if(d.pending.length) {
      const items=d.pending.filter(p=>p!==labels[d.topic]);
      lines.push({text:"To be confirmed"+(items.length?" — "+items.join(", "):""),color:"#885014"});
    }
    if(!lines.length) lines.push({text:d.dismissed?"Not applicable":d.excluded.length?"Outside current scope":"To be confirmed"});
    content.push({columns:[{text:labels[d.topic],bold:true,width:139},{stack:lines,width:"*"}],columnGap:12,margin:[0,6,0,6]});
  }
  const excluded=review.dimensions.flatMap(d=>d.excluded.map(display));
  if(excluded.length) content.push(heading("Outside current scope"),{ul:excluded});
  content.push(heading("Deliverables checklist"));
  if(!review.checklist.length) content.push({text:"No confirmed tasks yet."});
  for(const task of review.checklist) content.push({
    columns:[{width:14,canvas:[{type:"rect",x:0,y:2,w:9,h:9,lineWidth:1,lineColor:accent}]},{text:task,width:"*"}],
    columnGap:5,margin:[0,3,0,3],
  });
  return {
    info:{title:title||"Project brief",creator:"BriefReady"},
    pageSize:"A4",pageMargins:[48,72,48,58],
    defaultStyle:{fontSize:10.5,color:ink,lineHeight:1.3},
    header:{columns:[{text:"BriefReady   /   PROJECT BRIEF",bold:true,color:accent},
      {text:new Date().toLocaleDateString("en-GB",{dateStyle:"long"}),alignment:"right"}],margin:[48,30,48,0]},
    footer:(page,count)=>({text:"BriefReady     /     "+page+" of "+count,alignment:"right",margin:[48,12,48,0],fontSize:9,color:"#59627C"}),
    pageBreakBefore:(node,following)=>node.headlineLevel===1 && !following.length,
    content,
  };
}

export async function downloadBrief(review:Review,title:string) {
  const [pdf,fonts]=await Promise.all([import("pdfmake/build/pdfmake"),import("pdfmake/build/vfs_fonts")]);
  const doc=pdf.default.createPdf(briefDocument(review,title),undefined,undefined,fonts.default);
  const name=(title||"Project brief").replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"Project brief";
  return new Promise<void>((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error("PDF generation timed out")),30000);
    doc.download(name+" - BriefReady.pdf",()=>{clearTimeout(timeout);resolve();});
  });
}
