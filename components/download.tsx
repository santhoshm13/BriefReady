import { useState } from "react";
import { Download } from "lucide-react";
import type { Review } from "@/lib/rules";

export function DownloadBrief({review,title}:{review:Review;title:string}){
  const [pending,setPending]=useState(false);
  const [failed,setFailed]=useState(false);
  async function download(){
    setPending(true);setFailed(false);
    try {
      const {downloadBrief}=await import("@/lib/outputs/pdf");
      await downloadBrief(review,title);
    } catch {setFailed(true);}
    finally {setPending(false);}
  }
  return <>
    <button className="outline" disabled={pending} onClick={download}><Download/>{pending?"Preparing PDF…":"Download PDF"}</button>
    {failed && <p role="alert" className="error">PDF export failed. Retry or copy the brief.</p>}
  </>;
}
