import {useState} from "react";
import {compareScope} from "@/lib/workspace/compare";
import {openVersion,type Draft,type ProjectRow} from "@/lib/workspace/projects";

export function Compare({rows,draft,owner}:{rows:ProjectRow[];draft:Draft;owner:string}){
  const [result,setResult]=useState<ReturnType<typeof compareScope>>();
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  const latest=rows[0];
  if(!latest)return null;
  const current=draft.result&&draft.text===draft.source&&draft.project?.project_id===latest.project_id;
  return <details className="scopeTools"><summary>Compare scope and check for extra work</summary>
    <form onChange={()=>setResult(undefined)} onSubmit={async e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      const load=async(key:string)=>{
        const item=rows.find(r=>String(r.revision)===form.get(key));
        return item?(await openVersion(item,latest,owner)).result:draft.result;
      };
      setPending(true);setError("");setResult(undefined);
      try{
        const [before,after]=await Promise.all([load("before"),load("after")]);
        if(!before||!after)throw Error("Choose two analyzed briefs. A text-only draft has no scope to compare.");
        setResult(compareScope(before,after));
      }catch(e){setError(e instanceof Error?e.message:"Comparison failed.");}
      finally{setPending(false);}
    }}>
      {["before","after"].map((name,i)=><label key={name}>{i?"Compare with":"Original scope"}
        <select name={name} disabled={pending} defaultValue={i?(current?"draft":latest.revision):rows.at(-1)?.revision}>
          {i===1&&current&&<option value="draft">Current draft</option>}
          {rows.map(row=><option key={row.revision} value={row.revision}>Version {row.revision}</option>)}
        </select>
      </label>)}
      <button className="outline" disabled={pending}>Compare versions</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<div role="status">
      {result.message&&<><h3>Possible extra work</h3><p>Check wording changes before sending this message.</p><textarea aria-label="Scope change message" readOnly value={result.message} onFocus={e=>e.target.select()}/></>}
      {!result.changes.length&&<p>No agreed scope changes found.</p>}
      {result.changes.map(c=><section key={c.label}><strong>{c.label}</strong>
        {c.removed.length>0&&<p>Before · {c.removed.join(" • ")}</p>}
        {c.added.length>0&&<p>Now · {c.added.join(" • ")}</p>}
      </section>)}
      {result.conflicts.map(s=><p key={s}>New conflict · {s}</p>)}
      {result.opened.map((s,i)=><p key={i}>New question · {s}</p>)}
      {result.resolved.map((s,i)=><p key={i}>Resolved or removed · {s}</p>)}
    </div>}
  </details>;
}
