"use client";

import { useRef, useState } from "react";
import { ChartColumn, CheckCircle2, CircleAlert, X } from "lucide-react";
import run from "@/lib/ai/audit-benchmark.json";
import { Button } from "./ui/button";

const cases = run.cases;
const passed = cases.filter(c => c.passed).length;
const evidence = cases.flatMap(c => c.evidence);
const matched = evidence.filter(e => e.exact).length;
const mean = cases.reduce((sum, c) => sum + c.ms, 0) / cases.length;
const peak = Math.ceil(Math.max(...cases.map(c => c.ms)) / 500) * 500;
const seconds = (ms: number) => (ms / 1000).toFixed(2) + " s";
const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
}).format(new Date(run.started)) + " IST";

function Outcome({ pass }: { pass: boolean }) {
  const Icon = pass ? CheckCircle2 : CircleAlert;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${pass ? "text-[#206050]" : "text-[#982f27]"}`}>
      <Icon className="size-3.5" aria-hidden />{pass ? "Passed" : "Review"}
    </span>
  );
}

export function Benchmark() {
  const dialog = useRef<HTMLDialogElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const item = cases[index];

  function choose(next: number) {
    setIndex(next);
    details.current?.scrollTo(0, 0);
  }

  return (
    <section aria-labelledby="benchmark-title" className="br-paper min-w-0 rounded-2xl p-4 text-[#291913] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="benchmark-title" className="flex items-center gap-2 text-base font-semibold">
            <ChartColumn className="size-5 text-[#63371f]" aria-hidden /> AI reliability benchmark
          </h2>
          <p className="mt-1 text-xs text-[#503e36]">Recorded {date} · {cases.length} synthetic requests</p>
        </div>
        <Button variant="primary" size="sm" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
          View benchmark results
        </Button>
      </div>

      <div className="my-5 grid items-center gap-5 md:grid-cols-2">
        <div className="flex flex-wrap items-center gap-5 sm:gap-8">
          <div className="relative grid size-24 shrink-0 place-items-center sm:size-28">
            <svg viewBox="0 0 100 100" className="absolute size-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="43" fill="none" stroke="#dc9560" strokeWidth="9" />
              <circle cx="50" cy="50" r="43" fill="none" stroke="#278675" strokeWidth="9"
                pathLength="100" strokeDasharray={`${100 * passed / cases.length} 100`} />
            </svg>
            <div className="text-center">
              <strong className="block text-xl tabular-nums">{passed}/{cases.length}</strong>
              <span className="text-xs text-[#206050]">Passed</span>
            </div>
          </div>
          <dl className="grid gap-3">
            <div><dt className="text-xs text-[#503e36]">Exact quotes</dt>
              <dd className="text-lg font-semibold tabular-nums">{matched}/{evidence.length}</dd></div>
            <div><dt className="text-xs text-[#503e36]">Avg. response</dt>
              <dd className="text-lg font-semibold tabular-nums">{seconds(mean)}</dd></div>
          </dl>
        </div>
        <figure className="min-w-0 rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-3">
          <figcaption className="mb-3 text-xs font-semibold">Response time by case</figcaption>
          <div className="flex gap-2 text-[10px] tabular-nums text-[#503e36]">
            <div className="flex h-20 flex-col justify-between"><span>{peak / 1000} s</span><span>0</span></div>
            <div className="relative flex flex-1 gap-1">
              <div className="absolute inset-x-0 top-0 h-20 border-y border-[#e4d8d0]" aria-hidden />
              {cases.map(c => (
                <div key={c.id} className="relative min-w-0 flex-1 text-center" title={c.label + " · " + seconds(c.ms)}>
                  <div className="flex h-20 items-end justify-center">
                    <div className="w-full max-w-6 rounded-t-sm bg-[#a4643f]" style={{height: (c.ms / peak * 100) + "%"}} />
                  </div>
                  <span className="mt-1 block">{c.id}<span className="sr-only"> {c.label}, {seconds(c.ms)}</span></span>
                </div>
              ))}
            </div>
          </div>
        </figure>
      </div>
      <p className="text-xs leading-relaxed text-[#503e36]">
        Each case checks specific requirements against expected results. Exact quotes match the source text.
        Results can vary on new requests.
      </p>

      <dialog ref={dialog} aria-labelledby="benchmark-results" className="w-[min(94vw,920px)]">
        <div className="flex max-h-[86dvh] flex-col text-[#291913]">
          <header className="flex items-center justify-between gap-2 border-b border-[#e4d8d0] p-4 sm:px-6">
            <div>
              <h2 id="benchmark-results" className="text-lg font-semibold">Benchmark results</h2>
              <p className="text-xs text-[#503e36]">{passed} of {cases.length} passed · {date}</p>
            </div>
            <Button size="icon" variant="ghost" aria-label="Close benchmark results" onClick={() => dialog.current?.close()}>
              <X className="size-5" aria-hidden />
            </Button>
          </header>
          <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)] md:grid-rows-1">
            <div className="p-3 md:hidden">
              <label htmlFor="benchmark-case" className="mb-1 block text-xs font-semibold text-[#63371f]">Select a test case</label>
              <select id="benchmark-case" aria-label="Benchmark case" value={index} onChange={e => choose(Number(e.target.value))} className="br-field w-full text-sm">
                {cases.map((c,i) => <option key={c.id} value={i}>{c.id}. {c.label} · {c.passed ? "Passed" : "Review"}</option>)}
              </select>
            </div>
            <div className="hidden overflow-y-auto border-r border-[#e4d8d0] p-2 md:block">
              {cases.map((c,i) => (
                <button key={c.id} type="button" aria-pressed={i === index} onClick={() => choose(i)}
                  className={`br-focus grid w-full grid-cols-[1.6rem_1fr] gap-y-1 rounded-xl p-3 text-left text-sm ${i === index ? "bg-[#f8efe7] font-semibold" : "hover:bg-[#fcfaf8]"}`}>
                  <span className="br-mono text-xs text-[#63371f]">{String(c.id).padStart(2,"0")}</span>
                  {c.label}
                  <span className="col-start-2 flex items-center justify-between text-xs text-[#503e36]">
                    <Outcome pass={c.passed} />{seconds(c.ms)}
                  </span>
                </button>
              ))}
            </div>
            <div ref={details} className="space-y-4 overflow-y-auto px-4 pb-6 text-sm leading-relaxed md:p-6" tabIndex={0}>
              <div aria-live="polite">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#503e36]">
                  <Outcome pass={item.passed} /> {seconds(item.ms)}
                  {item.evidence.length > 0 && <span>{item.evidence.filter(e=>e.exact).length}/{item.evidence.length} exact quotes</span>}
                </div>
                <h3 className="mt-1 text-lg font-semibold">{item.id}. {item.label}</h3>
              </div>
              <div className="rounded-xl bg-[#f8efe7] p-4">
                <h4 className="mb-1 text-xs font-semibold text-[#63371f]">Test request</h4>
                <p className="whitespace-pre-wrap">{item.input}</p>
              </div>
              <div><h4 className="font-semibold">Expected result</h4><p>{item.expect}</p></div>
              <div>
                <h4 className="font-semibold">Actual result</h4>
                {item.noProject && <p>The greeting was rejected as a non-project message. No requirements were created.</p>}
                {item.evidence.map((e,i) => (
                  <div key={i} className="border-b border-[#e4d8d0] py-2">
                    <span className="mr-2 text-xs font-semibold capitalize text-[#63371f]">{e.status}</span>{e.claim}
                    <p className="text-xs text-[#503e36]">Line {e.lineId} · “{e.quote}”</p>
                  </div>
                ))}
                {item.blocked.map((claim,i) => <p key={i}>Blocked · {String(claim)}</p>)}
              </div>
              {!item.noProject && <>
                <div>
                  <h4 className="font-semibold">Deliverables checklist</h4>
                  {!item.checklist.length && <p>No confirmed tasks.</p>}
                  <ul className="list-disc pl-5">{item.checklist.map((task,i)=><li key={i}>{task}</li>)}</ul>
                </div>
                <div>
                  <h4 className="font-semibold">Follow-up questions</h4>
                  {!item.questions.length && <p>No open questions.</p>}
                  <ol className="list-decimal pl-5">{item.questions.map((q,i)=><li key={i}>{q}</li>)}</ol>
                </div>
              </>}
            </div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
