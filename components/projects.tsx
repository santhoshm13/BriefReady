import {Invitations} from "./invitations";
import {createLink} from "@/lib/workspace/sharing";
import {Compare} from "./compare";
import {useImperativeHandle,type Ref,useEffect,useRef,useState} from "react";
import {FolderOpen,History,CloudUpload,X} from "lucide-react";
import {cloud as client,listProjects,openVersion,saveVersion,type Draft,type ProjectRef,type ProjectRow} from "@/lib/workspace/projects";
import type {User} from "@supabase/supabase-js";

export function Projects({draft,disabled,onOpen,onSave,control,onExit}:{
  control:Ref<(signup:boolean,view?:"reviews"|"history")=>void>;onExit:()=>void;
  draft:Draft;disabled:boolean;onOpen:(draft:Draft)=>void;onSave:(project?:ProjectRef)=>void;
}){
  const cloud=client;
  const dialog=useRef<HTMLDialogElement>(null);
  const [user,setUser]=useState<User|null>(null);
  const [reviews,setReviews]=useState(false);
  const [shown,setShown]=useState(false);
  const [title,setTitle]=useState("");
  const [list,setList]=useState<ProjectRow[]>([]);
  const [selected,setSelected]=useState<ProjectRow>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [signup,setSignup]=useState(false);
  const active=user && draft.project?.owner===user.id ? draft.project : undefined;
  const canSave=Boolean(draft.text.trim()||draft.result);
  useEffect(()=>{
    const subscription=client?.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
    return ()=>subscription?.data.subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    if(!shown||!user)return;
    let ignore=false;
    listProjects(selected?.project_id).then(rows=>{if(!ignore)setList(rows);})
      .catch(e=>{if(!ignore)setError(e.message);});
    return ()=>{ignore=true;};
  },[user,shown,selected]);

  function show(signingUp=false,view?:"reviews"|"history"){
    setReviews(view==="reviews");
    setSelected(undefined);setList([]);setError("");setNotice("");setSignup(signingUp);
    if(view==="history"&&active)setSelected({...active,saved_at:""});
    setTitle(active?.title??"");
    setShown(true);
    dialog.current?.showModal();
  }
  useImperativeHandle(control,()=>show);
  async function perform(fn:()=>Promise<void>){
    if(busy)return;
    setBusy(true);setError("");setNotice("");
    try{await fn();}catch(e){setError(e instanceof Error?e.message:"Try again.");}
    finally{setBusy(false);}
  }
  function save(copy:boolean){
    if(!user)return;
    void perform(async()=>{
      const ref=await saveVersion(draft,title,user.id,copy);
      onSave(ref);
      setNotice("Saved "+ref.title+" · Version "+ref.revision);
      setSelected(undefined);
      setList(await listProjects());
    });
  }
  function open(row:ProjectRow){
    if(!user)return;
    if(canSave && !confirm("Replace the local workspace with "+row.title+" version "+row.revision+"? Save any local changes first. Cloud versions will be kept."))return;
    void perform(async()=>{
      const next=await openVersion(row,selected?(list[0]??selected):row,user.id);
      onOpen(next);dialog.current?.close();
    });
  }
  return <>
    <button className="outline" disabled={disabled} onClick={()=>show()}><FolderOpen/> Projects</button>
    <dialog className="projects" ref={dialog} aria-labelledby="project-title" onCancel={e=>{if(busy)e.preventDefault();}} onClose={()=>setShown(false)}>
      <button className="quiet close" disabled={busy} onClick={()=>dialog.current?.close()} aria-label="Close projects"><X/></button>
      <h2 id="project-title">{shown&&!user?(signup?"Create freelancer account":"Freelancer sign in"):selected?"Version history":"My projects"}</h2>
      {!shown ? null : !cloud ? <p className="hint">Cloud storage is not configured. Your draft is still available on this device.</p>
        : !user ? <form onSubmit={e=>{
          e.preventDefault();
          const fields=new FormData(e.currentTarget);
          const credentials={email:String(fields.get("email")).trim(),password:String(fields.get("password"))};
          void perform(async()=>{
            const response=signup?await cloud.auth.signUp({...credentials,options:{emailRedirectTo:location.origin,data:{display_name:String(fields.get("name")).trim(),specialty:String(fields.get("specialty")).trim()}}}):
              await cloud.auth.signInWithPassword(credentials);
            if(response.error)throw response.error;
            if(!response.data.session){setSignup(false);setNotice("Check your email to confirm your account, then sign in.");}
          });
        }}>
          <p>Sign in to save projects and reopen earlier versions across devices. You can still review and download briefs without an account.</p>
          {signup&&<>
            <label>Display name<input name="name" required maxLength={60} autoComplete="name"/></label>
            <label>Freelance specialty<input name="specialty" maxLength={90} placeholder="Web developer, designer…"/></label>
          </>}
          <label>Email<input type="email" name="email" autoComplete="email" required/></label>
          <label>Password<input type="password" name="password" autoComplete={signup?"new-password":"current-password"} minLength={signup?8:1} required/></label>
          <div className="actions">
            <button className="outline" disabled={busy}>{signup?"Create account":"Sign in"}</button>
            <button type="button" className="link" disabled={busy} onClick={()=>{setSignup(!signup);setError("");}}>{signup?"Use existing account":"Create account"}</button>
          </div>
        </form> : <>
          <div className="cloudRow"><span>{user.email}</span>
            <button className="link" disabled={busy} onClick={()=>void perform(async()=>{
              if(canSave&&!confirm("Sign out and clear the local draft? Save any changes first."))return;
              const {error}=await cloud.auth.signOut({scope:"local"});
              if(error)throw error;
              setList([]);setSelected(undefined);onExit();
              setNotice("Signed out. Local draft cleared.");
            })}>Sign out</button>
          </div>
          <button className="link" onClick={()=>{setReviews(!reviews);setSelected(undefined);setError("");}}>{reviews?"My projects":"Client reviews"}</button>
          {reviews?<Invitations/>:<>
          {selected?<><button className="link" onClick={()=>{setList([]);setSelected(undefined);}}>All projects</button>
            <h3>{selected.title}</h3><Compare rows={list} owner={user.id} draft={draft}/><p>Opening an older version loads it into your local workspace. Save again to create a new version without overwriting history.</p></>
          :<>
            {canSave && <div className="cloudSave">
              <label>Project name<input maxLength={90} value={title} placeholder="e.g. Bakery website" onChange={e=>setTitle(e.target.value)}/></label>
              <p className="hint">Save the request, review and decisions to Supabase. Each save adds a version. Later edits stay local until you save again.</p>
              <div className="actions">
                <button className="outline" disabled={busy||!title.trim()} onClick={()=>save(false)}><CloudUpload/>{active?"Save version":"Save project"}</button>
                {active&&<button className="link" disabled={busy||!title.trim()} onClick={()=>save(true)}>Save as new project</button>}
              </div>
            </div>}
            <h3>Saved projects</h3>
          </>}
          {!list.length&&!error&&<p className="hint">{selected?"Loading versions…":"No projects shown yet."}</p>}
          {list.map(row=><div className="cloudRow" key={row.project_id+":"+row.revision}>
            <div><strong>{row.title}</strong><small>Version {row.revision} · {new Date(row.saved_at).toLocaleString()}</small></div>
            {!selected && <button className="link" disabled={busy} onClick={()=>{setList([]);setSelected(row);}}><History/> History</button>}
            <button className="link" disabled={busy} onClick={()=>void perform(async()=>{
              if(await createLink(row,user.id))setReviews(true);
            })}>Share</button>
            <button className="outline" disabled={busy} onClick={()=>open(row)}>Open</button>
          </div>)}
          </>}
        </>}
      <p role="status">{busy?"Working…":notice}</p>
      {error&&<p className="error" role="alert">{error}</p>}
    </dialog>
  </>;
}
