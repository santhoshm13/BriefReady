"use client";
import {useEffect,useState} from "react";
import {cloud} from "@/lib/workspace/projects";
import type {ClientBrief,ClientResponse} from "@/lib/workspace/sharing";

export default function ClientConfirmation(){
  const [brief,setBrief]=useState<ClientBrief>();
  const [status,setStatus]=useState("Opening review…");
  const [sending,setSending]=useState(false);
  useEffect(()=>{
    const link=location.hash.slice(1);
    async function read(){
      if(!cloud||!/^[a-f0-9-]{36}$/i.test(link))throw Error();
      const {data,error}=await cloud.rpc("briefready_link",{link});
      if(!data||error||!Array.isArray(data.tasks)||!Array.isArray(data.questions))throw Error();
      setBrief(data);setStatus("");
    }
    read().catch(()=>setStatus("This link is unavailable, expired or already answered. Ask the freelancer for a new link."));
  },[]);
  return <main className="wrap panel clientConfirm">
    <strong>BriefReady · Client review</strong>
    {brief&&<form onSubmit={async e=>{
      e.preventDefault();if(!cloud||sending)return;
      const fields=new FormData(e.currentTarget);
      const answer:ClientResponse={tasks:brief.tasks.map((_,i)=>fields.has("task-"+i)),
        answers:brief.questions.map((_,i)=>String(fields.get("answer-"+i)||"").trim()),
        note:String(fields.get("note")||"").trim(),decision:fields.get("decision")==="approve"?"approve":"changes"};
      if(answer.decision==="approve"&&answer.tasks.includes(false))return setStatus("Check all deliverables to approve the scope or request changes.");
      if(answer.decision==="changes"&&!answer.note)return setStatus("Describe the changes you need.");
      if(!confirm("Send your response? This link accepts one reply."))return;
      setSending(true);
      try{
        const {data,error}=await cloud.rpc("briefready_link",{link:location.hash.slice(1),answer});
        if(error||data!==true)throw Error();
        setBrief(undefined);setStatus("Reply recorded. The freelancer can now review it.");
      }catch{setStatus("Unable to record your reply. Check your connection or ask for a new link.");}
      finally{setSending(false);}
    }}>
      <h1>{brief.title} · Version {brief.revision}</h1>
      <p style={{whiteSpace:"pre-wrap"}}>{brief.scope}</p>
      <h2>Check the work you agree to</h2>
      {brief.tasks.map((task,i)=><label key={i}><input type="checkbox" name={"task-"+i}/> {task}</label>)}
      {brief.questions.map((q,i)=><label key={i}>{q}<textarea maxLength={500} name={"answer-"+i}/></label>)}
      <label>Corrections or comments<textarea name="note" maxLength={1500}/></label>
      <label><input type="radio" name="decision" required value="approve"/> Approve the listed work</label>
      <label><input type="radio" name="decision" required value="changes"/> Request changes</label>
      <button className="primary" disabled={sending}>Send response</button>
    </form>}
    <p role="status">{status}</p>
  </main>;
}
