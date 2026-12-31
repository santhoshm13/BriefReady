import type {Review} from "../rules";
import {labels} from "../rules/questions";

const key=(s:string)=>s.toLowerCase().replace(/\s+/g," ").replace(/[.!]+$/,"").trim();
const difference=(a:string[],b:string[])=>a.filter(s=>!b.some(other=>key(s)===key(other)));

export function compareScope(before:Review,after:Review){
  const changes=after.dimensions.flatMap(d=>{
    const old=before.dimensions.find(b=>b.topic===d.topic);
    const values=(row:typeof old)=>row?[...row.agreed.map(f=>f.text),...row.excluded.map(f=>"Excluded · "+f.text)]:[];
    const a=values(old),b=values(d);
    const removed=difference(a,b),added=difference(b,a);
    return removed.length||added.length?[{label:labels[d.topic],removed,added}]:[];
  });
  const tasks=(r:Review)=>r.checklist.map(t=>t.replace(/ \(user supplied\)$/,""));
  const extra=difference(tasks(after),tasks(before));
  const open=(r:Review)=>[...r.questions,...r.remainingQuestions].map(q=>q.question);
  return {changes,extra,resolved:difference(open(before),open(after)),opened:difference(open(after),open(before)),
    conflicts:difference(after.conflicts.map(c=>c.reason),before.conflicts.map(c=>c.reason)),
    message:extra.length?"The following work differs from the previous brief: "+extra.join(", ")+". Can we confirm the change and review its impact on the price and delivery date before proceeding?":""};
}
