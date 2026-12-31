import { useRef, useState } from "react";
import { Check, MessagesSquare, X } from "lucide-react";
import type { Review } from "@/lib/rules";
import { applyReply, replyTargets, type Suggestion } from "@/lib/workspace/reply";
import { LIMIT } from "@/lib/workspace/review";

type Row = Suggestion & { decision?: "Approved" | "Rejected" };

export function Reply({ review, onApply }: { review: Review; onApply: (r: Review) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const approved = rows?.filter(r => r.decision === "Approved").length ?? 0;

  async function match() {
    if (!text.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 58000);
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/reply", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({reply:text, targets:replyTargets(review)}), signal:controller.signal,
      });
      const data = await response.json();
      if (request.current !== controller) return;
      if (!response.ok || !Array.isArray(data.suggestions)) {
        setError(data.error?.message || "Could not match this reply. Please retry.");
        return;
      }
      setRows(data.suggestions);
    } catch {
      if (request.current === controller) setError(controller.signal.aborted
        ? "Matching timed out. Try again or split the message." : "Couldn’t finish matching. Your text is here to retry.");
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function decide(index: number, next?: Review) {
    if (next) onApply(next);
    setRows(old => old?.map((r,i) => i === index ? {...r, decision:next ? "Approved" : "Rejected"} : r));
  }

  return <>
    <button className="outline replyOpen" onClick={() => dialog.current?.showModal()}>
      <MessagesSquare /> Review client reply
    </button>
    <dialog className="reply" ref={dialog} aria-labelledby="reply-title" onClose={() => {
      request.current?.abort();
      request.current = null;
      setText(""); setBusy(false); setRows(undefined); setError("");
    }}>
      <button className="close quiet" aria-label="Close reply" onClick={() => dialog.current?.close()}><X/></button>
      <h2 id="reply-title">Client reply</h2>
      {!rows ? <>
        <p>Paste the client’s response. Gemini receives the reply, questions and current scope. Remove sensitive details first.</p>
        <label htmlFor="reply">Client’s message</label>
        <textarea id="reply" value={text} disabled={busy} onChange={e => setText(e.target.value)}
          placeholder="Pickup only. Our budget is ₹25,000. We’ll supply the photos." />
        <p className={text.length > LIMIT ? "error" : "hint"}>{text.length} / {LIMIT} characters · Check numbered answers against the current question order.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy || !text.trim() || text.length > LIMIT} onClick={match}>
          {busy ? "Matching answers…" : "Match answers"}
        </button>
        {busy && <button className="quiet cancel" onClick={()=>{
          request.current?.abort();
          request.current = null;
          setBusy(false);
          setError("Matching cancelled. Your message is unchanged.");
        }}>Cancel matching</button>}
      </> : <>
        <p role="status">{rows.length ? approved + " approved · Each approval updates the draft immediately." : "No project answers found. Try including the question or more context."}</p>
        <details><summary>Original reply</summary><blockquote>{text}</blockquote></details>
        {rows.map((row,i) => {
          const next = !row.decision && row.kind === "answer" ? applyReply(review,row.id,row.answer) : undefined;
          const previous = review.dimensions.flatMap(d=>[...d.agreed,...d.excluded]).find(f=>f.id===row.id);
          const updated = next?.dimensions.flatMap(d=>[...d.agreed,...d.excluded]).find(f=>f.id===row.id);
          const hold = row.kind === "conflict" ? "Conflict · Check the existing scope with the client."
            : row.kind === "unclear" ? "Unclear · Ask for a specific answer."
            : row.kind === "unmatched" ? "Potential extra work · Check this against the agreed scope before adding it."
            : !next && /^delivery-(area|fee)$/.test(row.id) ? "Confirm delivery first, then check this detail."
            : !next ? "Cannot apply to the current questions. Review manually." : "";
          return <section className="replyRow" key={i}>
            <h3>{row.label}</h3>
            <blockquote>“{row.quote}”</blockquote>
            {row.answer !== row.quote && <p>Selected option · {row.answer}</p>}
            {row.decision ? <strong>{row.decision}</strong> : <>
              {(next || row.kind==="conflict") && <div className="replyDiff">
                <p><strong>Current</strong> · {previous?.text ?? "To be confirmed"}{previous?.status==="excluded" && " (excluded)"}</p>
                <p><strong>{next ? "After approval" : "Conflicting reply"}</strong> · {updated?.text ?? row.answer}</p>
                {next && review.checklist.filter(t=>!next.checklist.includes(t)).map(t=><p key={t}>Removes task · {t}</p>)}
                {next && next.checklist.filter(t=>!review.checklist.includes(t)).map(t=><p key={t}>Adds task · {t}</p>)}
              </div>}
              {hold && <p className="replyHold">{hold}</p>}
              {row.kind==="unmatched"&&<blockquote>Suggested reply · “Can we confirm whether ‘{row.quote}’ is additional work and review the price and timeline?”</blockquote>}
              <div className="actions">
                {next && <button className="primary" onClick={() => decide(i,next)}><Check/> Approve</button>}
                <button className="outline" onClick={() => decide(i)}>Reject</button>
              </div>
            </>}
          </section>;
        })}
        <div className="actions">
          <button className="link" onClick={() => { setText(""); setRows(undefined); }}>Another reply</button>
          <button className="outline" onClick={() => dialog.current?.close()}>Done</button>
        </div>
      </>}
    </dialog>
  </>;
}
