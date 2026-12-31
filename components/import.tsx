import {useEffect,useRef,useState} from "react";
import {Paperclip,Mic,X,Square} from "lucide-react";
import {fileLimit,formats} from "@/lib/imports";
import {LIMIT} from "@/lib/workspace/review";

export function ImportRequest({disabled,current,onUse}:{disabled:boolean;current:string;onUse:(value:string,origins:string[],append:boolean)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const active=useRef<AbortController|null>(null);
  const recorder=useRef<MediaRecorder|null>(null);
  const [file,setFile]=useState<File>();
  const original=useRef({text:"",locations:[] as string[]});
  const [preview,setPreview]=useState("");
  const [error,setError]=useState("");
  const [state,setState]=useState<"idle"|"asking"|"recording"|"reading"|"preview">("idle");
  const ext=file?.name.split(".").pop()?.toLowerCase() ?? "";
  const local=["txt","md","docx"].includes(ext);
  const combined=current.trim()?current+"\n"+preview:preview;
  const busy=["asking","recording","reading"].includes(state);
  function stop(){
    active.current?.abort();
    active.current=null;
    const rec=recorder.current;
    recorder.current=null;
    if(rec){
      rec.onstop=null;
      if(rec.state!=="inactive") rec.stop();
      rec.stream.getTracks().forEach(track=>track.stop());
    }
  }
  useEffect(()=>stop,[]);
  function select(f?:File){
    setPreview("");setError("");setState("idle");setFile(undefined);
    if(!f) return;
    if(!f.size || f.size>fileLimit) return setError("Choose a nonempty file up to 4 MB.");
    if(!/\.(txt|md|docx|pdf|png|jpe?g|webp|mp3|wav|ogg|flac|m4a|webm)$/i.test(f.name))
      return setError("Unsupported file. Choose one of the formats listed above.");
    setFile(f);
  }
  async function record(){
    stop();
    const token=new AbortController();
    active.current=token;
    select();setState("asking");
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(token.signal.aborted){stream.getTracks().forEach(t=>t.stop());return;}
      token.signal.addEventListener("abort",()=>stream.getTracks().forEach(t=>t.stop()),{once:true});
      const rec=new MediaRecorder(stream);
      recorder.current=rec;
      const chunks:Blob[]=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      rec.onerror=()=>{stop();setState("idle");setError("Recording failed. Try uploading an audio file.");};
      const timer=setTimeout(()=>{if(rec.state==="recording")rec.stop();},90000);
      token.signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
      rec.onstop=()=>{
        clearTimeout(timer);
        stream.getTracks().forEach(t=>t.stop());
        recorder.current=null;
        const suffix=rec.mimeType.includes("mp4")?"m4a":rec.mimeType.includes("ogg")?"ogg":"webm";
        select(new File(chunks,"Voice note."+suffix,{type:rec.mimeType}));
      };
      rec.start();
      setState("recording");
    } catch {
      stop();setState("idle");setError("Microphone unavailable. Allow access on HTTPS or localhost, or upload an audio file.");
    }
  }
  async function read(){
    if(!file) return;
    const token=new AbortController();
    active.current=token;
    const timer=setTimeout(()=>token.abort(),35000);
    setState("reading");setError("");
    try{
      let text:string;
      let locations:string[]=[];
      if(ext==="docx") text=(await import("@/lib/workspace/document")).wordText(new Uint8Array(await file.arrayBuffer()));
      else if(local) text=await file.text();
      else {
        const response=await fetch("/api/transcribe",{method:"POST",headers:{"Content-Type":formats[ext]},body:file,signal:token.signal});
        const result=await response.json();
        if(!response.ok) throw Error(result.error);
        text=result.text;locations=result.locations??[];
      }
      if(!text?.trim() || text.includes("\0")) throw Error("No readable text. Try a different format.");
      if(active.current!==token) return;
      original.current={text:text.trim(),locations};
      setPreview(text.trim());setState("preview");
    } catch(e){
      if(active.current!==token) return;
      setState("idle");setError(token.signal.aborted?"Timed out. Try a shorter file.":e instanceof Error?e.message:"Cannot read this file. Try again.");
    } finally {clearTimeout(timer);}
  }
  function acceptText(text:string){
    if(current.trim() && text===preview && !confirm("Replace your current request with this text?"))return;
    const origins=preview.split(/\r\n?|\n/).map((_,i)=>{
      const place=preview===original.current.text?original.current.locations[i]:"edited transcript";
      return [file?.name,place].filter(Boolean).join(" · ");
    });
    onUse(text,origins,text!==preview);dialog.current?.close();
  }
  return <>
    <div className="importBar">
      <button className="link" disabled={disabled} onClick={()=>dialog.current?.showModal()}><Paperclip/> Upload file</button>
      <button className="link" disabled={disabled} onClick={()=>{dialog.current?.showModal();void record();}}><Mic/> Record voice</button>
    </div>
    <dialog className="importDialog" ref={dialog} aria-labelledby="importTitle" onClose={()=>{stop();select();}}>
      <button className="close quiet" aria-label="Close import" onClick={()=>dialog.current?.close()}><X/></button>
      <h2 id="importTitle">Import requirements</h2>
      <p className="hint">Up to 4 MB · TXT, MD, DOCX, PDF, PNG, JPG, WebP, MP3, WAV, OGG, FLAC, M4A or WebM.</p>
      <input hidden type="file" ref={input} accept=".txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.webp,.mp3,.wav,.ogg,.flac,.m4a,.webm"
        onChange={e=>{select(e.target.files?.[0]);e.target.value="";}}/>
      {!busy && <div className="actions">
        <button className="outline" onClick={()=>input.current?.click()}><Paperclip/> Choose file</button>
        <button className="link" onClick={record}><Mic/> Record voice note</button>
      </div>}
      {file && <p>{file.name} · {Math.ceil(file.size/1024)} KB</p>}
      <p className="hint">TXT, Markdown and Word body text stay on this device during import. Transcription sends the selected PDF, image or audio to Gemini even in local review mode. Remove sensitive information first.</p>
      <div role="status">
        {state==="asking" && "Waiting for microphone permission…"}
        {state==="recording" && <button className="outline" onClick={()=>recorder.current?.stop()}><Square/> Stop recording · 90 s limit</button>}
        {state==="reading" && (local?"Reading file…":"Transcribing with Gemini…")}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {file && state==="idle" && <button className="primary" onClick={read}>{local?"Read document":"Transcribe with Gemini"}</button>}
      {state==="preview" && <>
        <label htmlFor="transcript">Verify wording, dates and amounts against the original</label>
        <textarea id="transcript" value={preview} onChange={e=>setPreview(e.target.value)}/>
        <p className={preview.length>LIMIT?"error":"hint"}>{preview.length} / {LIMIT} characters · The review cites this editable text. AI page and time labels are approximate. Editing clears them.</p>
        <div className="actions">
          {current.trim() && <button className="outline" disabled={!preview.trim()||combined.length>LIMIT} onClick={()=>acceptText(combined)}>Append to request</button>}
          <button className="outline" disabled={!preview.trim()||preview.length>LIMIT} onClick={()=>acceptText(preview)}>{current.trim()?"Replace request":"Use text"}</button>
        </div>
      </>}
    </dialog>
  </>;
}
