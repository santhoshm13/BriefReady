"use client";

import { useEffect, useRef, useState } from "react";
import {
  CircleHelp,
  Plus,
  ClipboardPaste,
  MessageSquareText,
  ShieldCheck,
  WandSparkles,
  ArrowRight,
  HardDrive,
  Coffee,
  ShoppingBag,
  BriefcaseBusiness,
  Pencil,
  X,
  LoaderCircle,
  ScanSearch,
  FileText,
  MessagesSquare,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  CircleAlert,
  RotateCcw,
  Copy,
  Check,
  Trash2,
  ChevronRight,
  TriangleAlert,
} from "lucide-react";
import type { Decision, Finding, Status, Topic } from "@/lib/contracts";
import { replay, reviewRows, LIMIT } from "@/lib/workspace/review";
import { updateDecision, type Review } from "@/lib/rules";
import { labels as topics } from "@/lib/rules/questions";
import { formatBrief, formatQuestions } from "@/lib/outputs";
import { Illustration } from "./illustration";
import { Audit } from "./audit";
import { Reply } from "./reply";
import { auditEvidence } from "@/lib/ai/audit";
import { localReview } from "@/lib/analysis/local";
import { integratedReview } from "@/lib/workspace/integrated";

const presets = [
  {
    label: "Bakery site",
    icon: Coffee,
    text: "Build a modern website for my bakery with a menu page and standard online ordering quickly.\nWe do NOT need online payments yet.",
  },
  {
    label: "Online store",
    icon: ShoppingBag,
    text: "I need a store with 3 pages and guest checkout. We need to launch tomorrow.\nActually, we need exactly 5 pages at launch. No customer login.\nMaybe add order tracking later.",
  },
  {
    label: "Portfolio",
    icon: BriefcaseBusiness,
    text: "Build a one-page portfolio with a contact form.\nI supply copy and photos. You deploy to my hosting by 10 February 2027.\nBudget ₹8,000. Done when a test message reaches my inbox.",
  },
];
const groups = [
  ["confirmed", "Confirmed", CircleCheck],
  ["unclear", "Unclear", CircleAlert],
  ["missing", "Missing", CircleDashed],
  ["excluded", "Out of scope", CircleMinus],
] as const;
const tabs = [
  ["Review", ScanSearch],
  ["Draft brief", FileText],
  ["Questions", MessagesSquare],
  ["Audit", ShieldCheck],
] as const;
const key = "briefready.draft.v1";
type Draft = { text: string; source: string; result: Review | null };
const blank: Draft = { text: "", source: "", result: null };

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const fallback = useRef<HTMLDialogElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      fallback.current?.showModal();
      fallback.current?.querySelector("textarea")?.select();
    }
  }
  return (
    <>
      <button className="primary compact" onClick={copy} disabled={!text}>
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : label}
      </button>
      <dialog ref={fallback}>
        <h2>Copy manually</h2>
        <p>Clipboard access is unavailable. Select and copy the text below.</p>
        <textarea aria-label="Copy text" readOnly value={text} />
        <button className="outline" onClick={() => fallback.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}

function Source({ text, selected, blocked }: { text: string; selected?: Finding; blocked: boolean }) {
  const start = selected?.start != null ? text.lastIndexOf("\n", selected.start - 1) + 1 : 0;
  return (
    <div className="source" tabIndex={0} aria-label="Original client request">
      {text.split("\n").map((line, i) => {
        const hit =
          selected?.lineId === i + 1 && selected.start !== null && selected.end !== null
            ? selected
            : null;
        return (
          <div key={i} className="line">
            <span>{i + 1}</span>
            <div>
              {hit ? (
                <>
                  {line.slice(0, hit.start! - start)}
                  <mark className={blocked ? "unclear" : hit.status}>{hit.quote}</mark>
                  {line.slice(hit.end! - start)}
                </>
              ) : (
                line || " "
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Workspace() {
  const [draft, setDraft] = useState<Draft>(blank);
  const [history, setHistory] = useState<Decision[][]>([]);
  const { text, source, result } = draft;
  const [ready, setReady] = useState(false);
  const [storage, setStorage] = useState(true);
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState("");
  const [target, setTarget] = useState<Finding>();
  const [answer, setAnswer] = useState("");
  const [plain, setPlain] = useState(true);
  const [channel, setChannel] = useState<Parameters<typeof formatQuestions>[1]>("whatsapp");
  const [decisionError, setDecisionError] = useState("");
  const help = useRef<HTMLDialogElement>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const left = useRef<HTMLElement>(null);
  const right = useRef<HTMLElement>(null);
  const controller = useRef<AbortController | null>(null);
  const inspected = selected && result ? auditEvidence(source, result).rows.find(r=>r.item.id===selected)?.evidence ?? undefined : undefined;
  const hasReview = !!result && !editing;
  const active = result ? reviewRows(result) : [];
  const pending = active.filter((f) => f.status === "unclear" || f.status === "missing");
  const oversize = text.length > LIMIT;
  const modified = !!result?.decisions.length;

  useEffect(() => {
    // Defer browser-only state until hydration has completed.
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(key);
        if (saved) {
          let value;
          try { value = JSON.parse(saved); } catch { value = null; }
          if (
            typeof value?.text === "string" &&
            typeof value.source === "string" &&
            (!value.result ||
              (["findings", "decisions", "questions", "warnings", "checklist", "blockedClaims"].every(
                (k) => Array.isArray(value.result[k]),
              ) &&
                value.result.findings.every(
                  (f: Finding) => f && typeof f.claim === "string" && typeof f.id === "string",
                )))
          ) {
            try {
              const result = value.result ? replay(value.result) : null;
              if (result && auditEvidence(value.source,result).rows.some(row =>
                !row.blockedReason && !row.evidence)) throw new Error("Invalid saved evidence");
              setDraft({text:value.text, source:value.source, result});
              setEditing(!!result && value.text !== value.source);
            } catch {
              setDraft({...blank, text:value.text});
              setError("Recovered your message. Analyze it again to rebuild the review.");
            }
          } else if (typeof value?.text === "string") {
            setDraft({...blank, text:value.text});
            setError("Recovered your message. Analyze it again to rebuild the review.");
          } else {
            setError("The saved draft could not be read. Paste your request to start again.");
          }
        }
      } catch {
        setStorage(false);
      }
      setReady(true);
    }, 0);
    return () => {
      clearTimeout(id);
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (text || result) localStorage.setItem(key, JSON.stringify(draft));
      else localStorage.removeItem(key);
    } catch {
      queueMicrotask(() => setStorage(false));
    }
  }, [draft, ready, result, text]);

  function replaceText(value: string) {
    setDraft((d) => ({ ...d, text: value.replace(/\r\n?/g, "\n") }));
    setError("");
  }
  function sample(value: string) {
    if (text.trim() && value !== text && !confirm("Replace your current request?")) return;
    replaceText(value);
    input.current?.focus();
  }
  async function paste() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) return setError("Your clipboard is empty. Paste or type a request.");
      sample(pasted);
    } catch {
      input.current?.focus();
      setError("Clipboard access is unavailable. Paste directly into the request box.");
    }
  }
  function reset() {
    if (
      (text || result) &&
      !confirm("Clear this request, its review and all saved edits from this browser?")
    )
      return;
    setDraft(blank);
    setLocal(false);
    setHistory([]);
    setError("");
    setTab(0);
    setSelected("");
    setEditing(false);
    requestAnimationFrame(() => input.current?.focus());
  }
  function focusSection(element: HTMLElement | null) {
    if (window.innerWidth <= 840) element?.scrollIntoView({ block: "start" });
  }
  function showTab(index: number) {
    setTab(index);
    if ((right.current?.getBoundingClientRect().top ?? 0) < 0) {
      right.current?.scrollIntoView({ block: "start" });
    }
  }
  async function analyze() {
    if (!ready || controller.current) return;
    if (text.trim().length < 8 || oversize) {
      setError("Enter a project request between 8 and 5,000 characters.");
      input.current?.focus();
      return;
    }
    if (modified && !confirm("A new analysis will replace your manual decisions. Continue?")) return;
    if (local) {
      try {
        const verified = localReview(text);
        if (!verified.findings.length) return setError("Local matching found no supported work. Add details or try Gemini.");
        const review = integratedReview({...verified, partial:true});
        setDraft({text,source:text,result:replay({...review,mode:"local"})});
        setHistory([]);
        setError("");
        setSelected("");
        setEditing(false);
        setTab(0);
        requestAnimationFrame(()=>focusSection(right.current));
      } catch {
        setError("Local matching failed. Your previous draft is preserved.");
      }
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setError("");
    const timer = setTimeout(() => request.abort(), 58000);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: request.signal,
      });
      const data = await response.json();
      request.signal.throwIfAborted();
      if (!response.ok) {
        setError(data.error?.message || "Unable to analyze this request. Try again.");
        return;
      }
      if (!Array.isArray(data.findings)) throw new Error();
      setDraft({ text, source: text, result: replay(data) });
      setHistory([]);
      setSelected("");
      setEditing(false);
      setTab(0);
      requestAnimationFrame(() => focusSection(right.current));
    } catch {
      setError(request.signal.reason === "cancelled" ? "Analysis cancelled. Your message is unchanged."
        : request.signal.aborted ? "Analysis timed out. Try again or shorten the request."
        : "Couldn’t finish the analysis. Your request is safe. Check your connection and retry.");
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setBusy(false);
    }
  }

  function inspect(id: string) {
    setSelected(id);
    requestAnimationFrame(() => {
      const mark = left.current?.querySelector("mark");
      mark?.scrollIntoView({ block: "nearest" });
      focusSection(left.current);
    });
  }
  function openEditor(id: string) {
    const item = result?.findings.find((f) => f.id === id);
    if (!item) return;
    setDecisionError("");
    setTarget(item);
    const decision = result?.decisions.find((d) => d.findingId === id);
    setAnswer(
      decision?.action === "confirm" ? decision.answer : item.status === "confirmed" ? item.claim : "",
    );
    editor.current?.showModal();
    requestAnimationFrame(() => editor.current?.querySelector("textarea")?.focus());
  }
  function applyReview(next: Review) {
    if (!result) return;
    setHistory(previous => [...previous.slice(-19), result.decisions]);
    setDraft({ ...draft, result: next });
    setSelected("");
  }
  function undo() {
    const previous = history.at(-1);
    if (!result || !previous) return;
    setDraft({...draft, result:replay(result,previous)});
    setHistory(history.slice(0,-1));
    setSelected("");
  }
  function change(id: string, decision?: Decision) {
    if (!result) return;
    const next = replay(result, updateDecision(result.decisions,id,decision ?? null));
    if (decision && !next.decisions.some(d => d.findingId === id)) {
      setDecisionError("Enter a specific answer. Use an exact date or amount where needed.");
      return;
    }
    applyReview(next);
    editor.current?.close();
  }
  const briefText = result ? formatBrief(result, plain ? "plain" : "markdown") : "";
  const targetQuestion = result && [...result.questions, ...result.remainingQuestions]
    .find(q => q.findingId === target?.id);

  function group(status: Status, label: string, Icon: typeof CircleCheck) {
    const rows = active.filter((f) => f.status === status);
    if (!rows.length) return null;
    return (
      <section id={"group-" + status} className={"group " + status} key={status}>
        <h3>
          <Icon />
          {label} <span>{rows.length}</span>
        </h3>
        {rows.map((f) => (
          <div className={"finding " + (selected === f.id ? "selected" : "")} key={f.id}>
            <div>
              <strong>{f.claim}</strong>
              {f.manual && <small>Confirmed by you</small>}
              {f.quote && (
                <button className="quote" onClick={() => inspect(f.id)}>
                  <b>L{f.lineId}</b>
                  <span>“{f.quote}”</span>
                </button>
              )}
              {!f.manual && (status === "unclear" || f.id.startsWith("conflict-")) && <small>{f.reason}</small>}
              {result?.conflicts.find(c=>c.findingId===f.id)?.relatedIds.map(id=>{
                const evidence = result.findings.find(row=>row.id===id);
                return evidence?.quote && <button key={id} className="quote" onClick={()=>inspect(id)}>
                  <b>L{evidence.lineId}</b><span>“{evidence.quote}”</span></button>;
              })}
            </div>
            {(status !== "excluded" || f.manual) && <button
              className="link"
              aria-label={
                (status === "confirmed" || status === "excluded" ? "Edit " : "Resolve ") + f.claim
              }
              onClick={() => openEditor(f.id)}
            >
              {status === "confirmed" || status === "excluded" ? (
                <Pencil />
              ) : (
                <>
                  Resolve <ChevronRight />
                </>
              )}
            </button>}
          </div>
        ))}
      </section>
    );
  }

  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <rect width="40" height="40" rx="11" fill="#6246ea" />
              <path d="M10 10h14a6 6 0 0 1 6 6H16v14h-6z" fill="white" />
              <path
                d="m19 24 4 4 9-10"
                stroke="white"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            BriefReady
          </div>
          <nav>
            <button className="quiet" onClick={() => help.current?.showModal()}>
              <CircleHelp />
              How it works
            </button>
            <button className="outline" onClick={reset} disabled={busy || !ready}>
              <Plus />
              New brief
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <h1>Project workspace</h1>
            <p>Turn a client request into a clear brief, checklist and follow-up questions.</p>
          </div>
          <span className="save" role="status">
            <HardDrive />
            {!storage
              ? "Storage unavailable · session only"
              : text || result
                ? "Draft saved on this device"
                : "Drafts saved on this device"}
          </span>
        </div>
        <div className="panels">
          <section className="panel request" ref={left} aria-label="Client request">
            <div className="panelhead">
              <h2>
                <MessageSquareText />
                Client request
              </h2>
              {hasReview ? (
                <button
                  className="link"
                  onClick={() => {
                    setEditing(true);
                    setSelected("");
                  }}
                >
                  <Pencil />
                  Edit request
                </button>
              ) : (
                <button className="link" disabled={busy || !ready} onClick={paste}>
                  <ClipboardPaste />
                  Paste
                </button>
              )}
            </div>
            {hasReview ? (
              <>
                <Source text={source} selected={inspected} blocked={result.blockedClaims.some(c=>c.id===selected)} />
                {result.mode && <p className="hint">
                  {result.mode === "local" ? "Local review · limited coverage" :
                    result.partial ? "Gemini · partial verification" : "Gemini · source checked"}
                  {result.telemetry && " · " + (result.telemetry.elapsedMs/1000).toFixed(1) + " s"}
                </p>}
                {inspected ? <div className="sourceSelection">
                  <span role="status">Line {inspected.lineId} · {result.blockedClaims.some(c=>c.id===selected)
                    ? "Blocked claim" : topics[inspected.topic]}</span>
                  <button className="link" onClick={()=>setSelected("")}>Clear highlight</button>
                </div> : <p className="hint">Select a quote in the review to highlight its source.</p>}
                <button className="outline mobile" onClick={() => focusSection(right.current)}>
                  Back to {tabs[tab][0]} <ArrowRight />
                </button>
                <div className="coverage">
                  <h3>
                    Scope coverage <span>{result.coverage} of 7 topics</span>
                  </h3>
                  <div className="meter">
                    {Object.keys(topics).map((t) => (
                      <i
                        key={t}
                        className={
                          result.findings.some((f) => f.topic === t && f.status !== "missing") ? "filled" : ""
                        }
                      />
                    ))}
                  </div>
                  <p aria-live="polite">
                    {result.readiness.readyToQuote ? <><CircleCheck/>Ready to quote</> : "Needs review"}
                    {" · "}{result.readiness.resolved} of 7 settled
                  </p>
                  {result.quoteGuidance.steps.length > 0 && (
                    <details className="quoteSteps">
                      <summary>
                        {result.quoteGuidance.steps.length} {result.quoteGuidance.steps.length === 1 ? "decision" : "decisions"} before quoting
                      </summary>
                      <div>
                        {result.quoteGuidance.steps.map(step => (
                          <button key={step.findingId} onClick={() => openEditor(step.findingId)}
                            aria-label={"Answer " + step.question}>
                            <span>{step.question}<small>{step.reason}</small></span>
                            <ArrowRight />
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                  {result.warnings.filter(w => !result.quoteGuidance.steps.some(step => step.reason === w)
                    && (w !== result.quoteGuidance.summary || !w.startsWith("Resolve before quoting"))).map((w) => (
                    <p key={w}>
                      <TriangleAlert />
                      {w}
                    </p>
                  ))}
                  <button className="outline auditLink" onClick={()=>{
                    showTab(3);
                    focusSection(right.current);
                  }}>
                    <ShieldCheck/>View verification audit
                    {result.blockedClaims.length>0 && <span>{result.blockedClaims.length} blocked</span>}
                    <ChevronRight/>
                  </button>
                </div>
                <button className="quiet clear" onClick={reset}>
                  <Trash2 />
                  Clear local draft
                </button>
              </>
            ) : (
              <>
                <div className={"textarea " + (error || oversize ? "invalid" : "")}>
                  <textarea
                    ref={input}
                    aria-label="Client message"
                    disabled={!ready || busy}
                    value={text}
                    onChange={(e) => replaceText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        analyze();
                      }
                    }}
                    placeholder="Paste a client email, chat message or project request here…"
                  />
                  <div className="counter">
                    <span>{text.length.toLocaleString("en-US")} / 5,000</span>
                    {text && (
                      <button className="quiet" disabled={busy} onClick={() => replaceText("")}>
                        <X />
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {(error || oversize) && (
                  <p role="alert" className="error">
                    {oversize ? "Shorten the request to 5,000 characters or fewer." : error}
                  </p>
                )}
                <div className="samples">
                  <p>Try a sample</p>
                  <div>
                    {presets.map(({ label, icon: Icon, text: example }) => (
                      <button
                        key={label}
                        className="chip"
                        disabled={busy || !ready}
                        onClick={() => sample(example)}
                      >
                        <Icon />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <select aria-label="Analysis mode" className="modeSelect" disabled={busy || !ready}
                  value={local ? "local" : "ai"} onChange={e=>{setLocal(e.target.value==="local"); setError("");}}>
                  <option value="ai">Gemini analysis</option>
                  <option value="local">Local review · limited coverage</option>
                </select>
                <button className="primary" disabled={busy || !ready || oversize} onClick={analyze}>
                  {busy ? (
                    <>
                      <LoaderCircle className="spin" />
                      Analyzing request…
                    </>
                  ) : (
                    <>
                      <WandSparkles />
                      Analyze request
                      <ArrowRight />
                    </>
                  )}
                </button>
                {busy && <button className="quiet cancel" onClick={()=>controller.current?.abort("cancelled")}>
                  Cancel analysis
                </button>}
                {editing && (
                  <button
                    className="quiet cancel"
                    disabled={busy}
                    onClick={() => {
                      replaceText(source);
                      setEditing(false);
                    }}
                  >
                    Cancel and return to review
                  </button>
                )}
                <p className="privacy">
                  <ShieldCheck />
                  {local ? "Runs on this device. Reply matching still uses Gemini." :
                    "Sent to Gemini for analysis. Remove sensitive details first."}
                </p>
              </>
            )}
          </section>
          <section className="panel output" ref={right} aria-label="Analysis results">
            <div className="tabs">
              {tabs.map(([name, Icon], i) => (
                <button
                  key={name}
                  aria-label={name}
                  className={i === tab ? "current" : ""}
                  aria-pressed={i === tab}
                  onClick={() => showTab(i)}
                >
                  <Icon />
                  {name}
                  {i === 2 && hasReview && !!result.questions.length && <b>{result.questions.length}</b>}
                </button>
              ))}
            </div>
            {hasReview && history.length > 0 && <div className="undoBar">
              <span role="status">Draft updated · {result.decisions.length} decisions</span>
              <button className="link" onClick={undo}><RotateCcw/> Undo last change</button>
            </div>}
            {tab === 3 && !busy && !editing ? (
              <Audit result={result} source={source} inspect={inspect} selected={selected}/>
            ) : !hasReview ? (
              <div className="empty" role="status">
                {busy ? <div className="scanLoading" aria-hidden="true"><ScanSearch/><i/><i/><i/></div> : <Illustration />}
                <h2>
                  {busy
                    ? "Reviewing your request…"
                    : editing
                      ? "Your last review is safe"
                      : ["Your review starts here", "Your draft brief", "Questions for your client"][
                          tab
                        ]}
                </h2>
                <p>
                  {busy
                    ? "Checking the request for evidence and open decisions."
                    : editing
                      ? "Analyze the updated request or cancel to keep your previous review."
                      : [
                          "Analyze a request to see what’s confirmed, what’s unclear and what’s missing.",
                          "Analyze a request to build an editable brief and a checklist of agreed work.",
                          "Analyze a request to get prioritized questions you can copy into a message.",
                        ][tab]}
                </p>
              </div>
            ) : (
              <div className="review">
                {tab === 0 && (
                  <>
                    <h2>Scope review</h2>
                    <p className="hint">
                      {pending.length ? pending.length + " open items to clarify." : "No open items."}{" "}
                      Review each finding before sharing.
                    </p>
                    <div className="jump">
                      {groups.map(([s, name, I]) => {
                        const total = active.filter((f) => f.status === s).length;
                        return (
                          total > 0 && (
                            <a key={s} className={s} href={"#group-" + s}>
                              <I />
                              {total} {name}
                            </a>
                          )
                        );
                      })}
                    </div>
                    {groups.map(([s, l, I]) => group(s, l, I))}
                    {result.decisions.some((d) => d.action === "dismiss") && (
                      <details>
                        <summary>Dismissed items</summary>
                        {result.decisions
                          .filter((d) => d.action === "dismiss")
                          .map((d) => (
                            <div className="finding" key={d.findingId}>
                              {result.findings.find((f) => f.id === d.findingId)?.claim}
                              <button className="link" onClick={() => change(d.findingId)}>
                                <RotateCcw />
                                Restore
                              </button>
                            </div>
                          ))}
                      </details>
                    )}
                    <button
                      className="outline next"
                      onClick={() => {
                        setTab(1);
                        right.current?.scrollIntoView({ block: "start" });
                      }}
                    >
                      View draft brief <ArrowRight />
                    </button>
                  </>
                )}
                {tab === 1 && (
                  <>
                    <h2>Project brief</h2>
                    <p className="hint">Edit an item to update your brief and client questions.</p>
                    {(Object.keys(topics) as Topic[]).map((t) => {
                      const rows = active.filter((f) => f.topic === t && f.status !== "excluded");
                      return (
                        rows.length > 0 && (
                          <section className="briefrow" key={t}>
                            <h3>{topics[t]}</h3>
                            {rows.map((f) => (
                              <button key={f.id} onClick={() => openEditor(f.id)}>
                                <span>
                                  {f.claim}
                                  {(f.status === "unclear" || f.status === "missing") && <small>To be confirmed</small>}
                                  {f.manual && <small>Confirmed by you</small>}
                                </span>
                                <Pencil />
                              </button>
                            ))}
                          </section>
                        )
                      );
                    })}
                    {active.some(f=>f.status==="excluded") && <section className="briefrow">
                      <h3>Outside current scope</h3>
                      {active.filter(f=>f.status==="excluded").map(f=><p key={f.id} className="hint">{f.claim}</p>)}
                    </section>}
                    <h3 className="checkheading">Deliverables checklist</h3>
                    {result.checklist.length ? (
                      result.checklist.map((c) => (
                        <p className="task" key={c}>
                          <CircleCheck />
                          {c}
                        </p>
                      ))
                    ) : (
                      <p className="hint">No confirmed deliverables yet.</p>
                    )}
                    <div className="actions">
                      <select
                        aria-label="Brief format"
                        value={plain ? "text" : "md"}
                        onChange={(e) => setPlain(e.target.value === "text")}
                      >
                        <option value="text">Plain text</option>
                        <option value="md">Markdown</option>
                      </select>
                      <CopyButton text={briefText} label="Copy brief & checklist" />
                    </div>
                  </>
                )}
                {tab === 2 && (
                  <>
                    <h2>Client questions</h2>
                    <Reply review={result} onApply={applyReview}/>
                    <p className="hint">
                      Example choices only. Nothing is agreed until you confirm an answer.
                    </p>
                    {result.remainingQuestions.length > 0 && <p className="hint">{result.remainingQuestions.length} more in the queue. Answer or dismiss a question to see the next one.</p>}
                    {!result.questions.length ? (
                      <p className="task">
                        <CircleCheck />
                        No outstanding questions.
                      </p>
                    ) : (
                      <>
                        {result.questions.map((q, i) => (
                          <section key={q.findingId} className="question">
                            <small>{q.priority === "blocker" ? "Blocker" : "Scope risk"}</small>
                            <h3>
                              {i + 1}. {q.question}
                            </h3>
                            {q.options.map((o, j) => (
                              <p key={o}>
                                {String.fromCharCode(65 + j)}) {o}
                              </p>
                            ))}
                            <button className="link" onClick={() => openEditor(q.findingId)}>
                              Add answer <ChevronRight />
                            </button>
                          </section>
                        ))}
                        <div className="actions">
                          <select
                            aria-label="Question format"
                            value={channel}
                            onChange={(e) => setChannel(e.target.value as typeof channel)}
                          >
                            <option value="whatsapp">WhatsApp</option>
                            <option value="slack">Slack</option>
                            <option value="plain">Plain text</option>
                            <option value="email">Email</option>
                          </select>
                          <CopyButton
                            text={formatQuestions(result.questions, channel)}
                            label="Copy questions"
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
      <dialog ref={help}>
        <button className="close quiet" aria-label="Close help" onClick={() => help.current?.close()}>
          <X />
        </button>
        <h2>How it works</h2>
        <ol>
          <li>
            Paste one client message or choose a sample. Remove private information before sending it to
            Gemini.
          </li>
          <li>
            Analyze the request. Click a quote to compare the finding with the original text. AI can make
            mistakes.
          </li>
          <li>
            Resolve open items with the client’s answers. Edit or dismiss a finding to update the draft
            and questions.
          </li>
          <li>
            Copy the brief or questions. You decide what to send. New brief clears the saved draft from
            this browser.
          </li>
        </ol>
        <button className="primary" onClick={() => help.current?.close()}>
          Got it
        </button>
      </dialog>
      <dialog ref={editor}>
        <button
          className="close quiet"
          aria-label="Close editor"
          onClick={() => editor.current?.close()}
        >
          <X />
        </button>
        {target && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (answer.trim())
                change(target.id, { findingId: target.id, action: "confirm", answer: answer.trim() });
            }}
          >
            <h2>{topics[target.topic]}</h2>
            <p>{targetQuestion?.question ?? target.claim}</p>
            {targetQuestion && <p className="hint">Examples include {targetQuestion.options.join(" · ")}</p>}
            {target.quote && <blockquote>“{target.quote}”</blockquote>}
            <label htmlFor="answer">Confirmed detail</label>
            <textarea
              id="answer"
              value={answer}
              maxLength={500}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Enter the agreed requirement in full…"
            />
            {decisionError ? <p className="error" role="alert">{decisionError}</p> :
              <p className="hint">Your answer will be marked as user supplied.</p>}
            <button className="primary" disabled={!answer.trim()}>
              Confirm detail
            </button>
            <div className="actions">
              <button
                className="quiet"
                type="button"
                onClick={() => change(target.id, { findingId: target.id, action: "dismiss" })}
              >
                Doesn’t apply
              </button>
              {result?.decisions.some((d) => d.findingId === target.id) && (
                <button className="link" type="button" onClick={() => change(target.id)}>
                  Restore original
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
