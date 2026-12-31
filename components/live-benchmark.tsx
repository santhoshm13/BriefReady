import {useEffect,useRef,useState} from "react";
import scenarios from "@/tests/fixtures/cases.json";
import {measure} from "@/lib/ai/metrics";
import type {Finding} from "@/lib/contracts";

type Row={id:number;ms:number;error?:string;findings?:Finding[];score?:ReturnType<typeof measure>};
export function LiveBenchmark(){
  const [rows,setRows]=useState<Row[]>([]);
  const [busy,setBusy]=useState(false);
  const run=useRef<AbortController|null>(null);
  useEffect(()=>()=>run.current?.abort(),[]);
  async function start(){
    if(run.current)return;
    const ctrl=new AbortController();
    run.current=ctrl;setRows([]);setBusy(true);
    try {
      for(const {id,input} of scenarios){
        if(ctrl.signal.aborted)break;
        const t=Date.now();
        const row:Row={id,ms:0};
        try {
          const response=await fetch("/api/analyze",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({text:input}),signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(60000)])});
          const data=await response.json();
          if(id===14 && response.status===422 && data.error?.code==="NO_PROJECT") row.findings=[];
          else if(!response.ok) row.error=data.error?.message||"Analysis failed";
          else if(id===14) row.error="A greeting was accepted as a project.";
          else {
            row.findings=data.findings.filter((f:Finding)=>f.status!=="missing");
            row.score=measure(id,input,data.findings);
            if(data.partial || data.blockedClaims?.length) row.error="Partial evidence. Review blocked items.";
          }
          if([429,503].includes(response.status)) ctrl.abort();
        } catch {
          if(ctrl.signal.aborted)break;
          row.error="Request failed or timed out.";
        }
        row.ms=Date.now()-t;setRows(prev=>[...prev,row]);
        if(!ctrl.signal.aborted && id!==15) await new Promise<void>(resolve=>{
          const timer=setTimeout(resolve,5100);
          ctrl.signal.addEventListener("abort",()=>{clearTimeout(timer);resolve();},{once:true});
        });
      }
    } finally {setBusy(false);run.current=null;}
  }
  const totals=rows.reduce((s,r)=>({correct:s.correct+(r.score?.correct??0),total:s.total+(r.score?.total??0),
    missed:s.missed+(r.score?.missed??0),falseCount:s.falseCount+(r.score?.falseClaims.length??0)}),
    {correct:0,total:0,missed:0,falseCount:0});
  return <section className="liveBench">
    <h3>Live benchmark</h3>
    <p className="hint">Sends 15 synthetic requests to Gemini using server quota. Allow several minutes. Your draft stays untouched.</p>
    <button className="outline" onClick={()=>busy?run.current?.abort():start()}>{busy?"Stop benchmark":"Run live benchmark"}</button>
    {!!rows.length && <>
      <p role="status">{rows.length}/15 attempted · {busy?"Running":rows.length===15?"Finished":"Stopped"} · {rows.filter(r=>r.error).length} issues</p>
      <p>Key labels correct · {totals.correct}/{totals.total} · Missed {totals.missed} · False confirmations {totals.falseCount}</p>
      <p className="hint">Checks selected claims against expected wording and status. Failed requests are unscored. Inspect the results for paraphrases and extra claims.</p>
      {rows.map(r=><details key={r.id}>
        <summary>Case {r.id} · {(r.ms/1000).toFixed(1)} s · {r.error||r.score?.errors.length||r.score?.falseClaims.length||r.score?.exact!==r.score?.count?"Review":"Passed"}</summary>
        <blockquote>{scenarios[r.id-1].input}</blockquote>
        <p>Expected · {scenarios[r.id-1].expect}</p>
        {r.error && <p className="error">{r.error}</p>}
        {r.score && <p>{r.score.exact}/{r.score.count} exact quotes · {r.score.correct}/{r.score.total} correct labels</p>}
        {r.score?.errors.map(e=><p key={e}>{e}</p>)}
        {r.score?.falseClaims.map((c,i)=><p key={i}>Unexpected confirmation · {c}</p>)}
        {r.findings?.map(f=><p key={f.id}>{f.status} · {f.claim} · “{f.quote}”</p>)}
      </details>)}
    </>}
  </section>;
}
