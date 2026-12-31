import {useEffect,useRef,useState} from "react";
import {Menu, X, UserRound, FolderOpen, FilePlus, LogOut, History, ClipboardCheck, HelpCircle} from "lucide-react";
import {cloud} from "@/lib/workspace/projects";
import type {User} from "@supabase/supabase-js";

export function Account({busy,onProjects,onReset,onGuide,onReviews,onHistory,onExit}:{
  busy:boolean;onProjects:(signup:boolean)=>void;onReset:()=>void;onGuide:()=>void;onReviews:()=>void;onHistory:()=>void;onExit:()=>void;
}){
  const panel=useRef<HTMLDialogElement>(null);
  const [user,setUser]=useState<User|null>(null);
  const [status,setStatus]=useState("");
  const [waiting,setWaiting]=useState(false);
  useEffect(()=>{
    const sub=cloud?.auth.onAuthStateChange((_,session)=>setUser(session?.user??null));
    return ()=>sub?.data.subscription.unsubscribe();
  },[]);
  function go(action:()=>void){panel.current?.close();action();}
  const name=String(user?.user_metadata?.display_name||user?.email?.split("@")[0]||"Guest");
  return <>
    <button aria-label="Freelancer menu" className="quiet menuButton" disabled={busy}
      onClick={()=>{setStatus("");panel.current?.showModal();}}><Menu/></button>
    <dialog className="projects account" ref={panel} aria-label="Freelancer account">
      <button className="quiet close" aria-label="Close menu" onClick={()=>panel.current?.close()}><X/></button>
      <h2><UserRound/> {user?"Freelancer account":"Guest workspace"}</h2>
      {user?<><h3>{name}</h3><p>{user.email}</p>
        <details className="scopeTools"><summary>Edit profile</summary>
          <form key={user.id} onSubmit={async e=>{
            e.preventDefault();if(!cloud)return;
            const fields=new FormData(e.currentTarget);
            const display_name=String(fields.get("name")).trim();
            if(!display_name)return setStatus("Enter your name.");
            setWaiting(true);
            try {
              const {error}=await cloud.auth.updateUser({data:{display_name,specialty:String(fields.get("specialty")).trim()}});
              setStatus(error?.message||"Profile updated.");
            }catch{setStatus("Profile update failed. Retry.");}finally{setWaiting(false);}
          }}>
            <label>Display name<input name="name" defaultValue={name} maxLength={60} required/></label>
            <label>Freelance specialty<input name="specialty" defaultValue={String(user.user_metadata?.specialty||"")} maxLength={90}/></label>
            <button className="outline" disabled={waiting}>Save profile</button>
          </form>
        </details>
      </>:<><p>Sign in to keep separate projects, revisit saved versions and review client responses.</p>
        <button className="outline" onClick={()=>go(()=>onProjects(false))}>Sign in</button>
        <button className="link" onClick={()=>go(()=>onProjects(true))}>Create account</button></>}
      <div className="accountLinks">
        <button onClick={()=>go(onReset)}><FilePlus/> New brief</button>
        <button onClick={()=>go(()=>onProjects(false))}><FolderOpen/> My projects</button>
        <button onClick={()=>go(onHistory)}><History/> Version history</button>
        {user&&<button onClick={()=>go(onReviews)}><ClipboardCheck/> Client reviews</button>}
        <button onClick={()=>go(onGuide)}><HelpCircle/> How it works</button>
        {user&&<button disabled={waiting} onClick={async()=>{
          if(!cloud||!confirm("Sign out and clear this browser’s working draft? Save any local changes in Projects first."))return;
          setWaiting(true);
          try{
            const {error}=await cloud.auth.signOut({scope:"local"});
            if(error)setStatus(error.message);else go(onExit);
          }catch{setStatus("Sign out failed. Retry.");}finally{setWaiting(false);}
        }}><LogOut/> Sign out</button>}
      </div>
      <p role="status">{status}</p>
    </dialog>
  </>;
}
