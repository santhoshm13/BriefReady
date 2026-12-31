import type {Review} from "../rules";

export const split=(value:string)=>value.split(/\r\n?|\n/);
export function alignSources(previous:string,next:string,labels:string[]=[]){
  const a=split(previous),b=split(next);
  const result=b.map(()=>"Edited text");
  let i=0;
  while(i<a.length&&i<b.length&&a[i]===b[i]){
    result[i]=labels[i]||"Client message";i++;
  }
  for(let j=1;j<=Math.min(a.length,b.length)-i&&a.at(-j)===b.at(-j);j++)
    result[b.length-j]=labels[a.length-j]||"Client message";
  return result;
}
export function crossSource(review:Review,labels:string[]){
  return review.conflicts.flatMap(c=>{
    const evidence=review.findings.filter(f=>c.relatedIds.includes(f.id)).flatMap(f=>
      f.status==="missing"?[]:(f.evidence??[f]).map(item=>({line:item.lineId,quote:item.quote,origin:labels[item.lineId-1]||"Client message"})));
    return new Set(evidence.map(e=>e.origin)).size>1 ? [{...c,evidence}]:[];
  });
}
