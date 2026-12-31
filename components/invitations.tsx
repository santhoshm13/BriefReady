import {useCallback,useEffect,useState} from "react";
import {cloud} from "@/lib/workspace/projects";
import type {Invitation} from "@/lib/workspace/sharing";

export function Invitations(){
  const [now,setNow]=useState(()=>Date.now());
  const [rows,setRows]=useState<Invitation[]>([]);
  const [status,setStatus]=useState("Loading client reviews…");
  const refresh=useCallback(async()=>{
    if(!cloud)return;
    const {data,error}=await cloud.from("briefready_reviews")
      .select("id,brief,answered_at,expires_at,revoked,response").order("created_at",{ascending:false});
    if(error){setStatus("Cannot load client reviews. Check your connection or Supabase setup.");return;}
    setNow(Date.now());setRows(data);setStatus(data.length?"":"No client reviews yet. Use Share on a saved project.");
  },[]);
  useEffect(()=>{
    void Promise.resolve().then(refresh);
    const handle=setInterval(refresh,30000);
    return ()=>clearInterval(handle);
  },[refresh]);
  return <>
    <div className="cloudRow"><strong>Client reviews</strong><button className="link" onClick={refresh}>Refresh</button></div>
    <p role="status">{status}</p>
    {rows.map(r=>{
      const closed=r.revoked||Date.parse(r.expires_at)<=now;
      const url=location.origin+"/confirm#"+r.id;
      return <section className="scopeTools" key={r.id}>
        <strong>{r.brief.title} · Version {r.brief.revision}</strong>
        {r.response?<><p>{r.response.decision==="approve"?"Scope approved":"Changes requested"} · {new Date(r.answered_at!).toLocaleString()}</p>
          {r.brief.tasks.map((task,i)=><p key={i}>{r.response?.tasks[i]?"Approved":"Review"} · {task}</p>)}
          {r.brief.questions.map((q,i)=><p key={i}>{q} · {r.response?.answers[i]||"No answer"}</p>)}
          <p>{r.response.note}</p><small>Review these answers before changing the brief. The saved version is unchanged.</small></>:
          closed?<p>{r.revoked?"Revoked":"Expired"}</p>:<>
            <p>Valid until {new Date(r.expires_at).toLocaleString()}. Anyone with this link can reply once.</p>
            <input aria-label="Client link" value={url} readOnly onFocus={e=>e.target.select()}/>
            <div className="actions"><button className="link" onClick={async()=>{
              try{await navigator.clipboard.writeText(url);setStatus("Link copied.");}catch{setStatus("Select and copy the link manually.");}
            }}>Copy link</button>
            <button className="quiet" onClick={async()=>{
              if(!cloud||!confirm("Revoke this link? It cannot be used again."))return;
              const {error}=await cloud.from("briefready_reviews").update({revoked:true}).eq("id",r.id);
              if(error)setStatus("Could not revoke link.");else await refresh();
            }}>Revoke link</button></div>
          </>}
      </section>;
    })}
  </>;
}
