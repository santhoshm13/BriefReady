"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import type { Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import {
  computeScopeMetrics,
  formalTopicLabels,
} from "@/lib/ui/signals";
import { cn } from "@/lib/ui/cn";

/* ===== 5. Milestone Scope Readiness Gate (Top Horizontal Bar) ===== */
export function ReadinessGate({
  source,
  result,
  onOpenEditor,
}: {
  source: string;
  result: Review;
  onOpenEditor: (findingId: string) => void;
}) {
  const { dealBreakersCleared, blockedCount } = computeScopeMetrics(source, result);
  const intakeParsed = result.coverage > 0 || result.findings.length > 0;
  const quoteReady = dealBreakersCleared && blockedCount === 0 && !result.partial;

  const gates = [
    {
      label: "Scope coverage",
      done: intakeParsed,
      note: `${result.coverage} of 7 areas cited`,
    },
    {
      label: "Open questions",
      done: dealBreakersCleared,
      note:
        result.readiness.blockers.length > 0
          ? `${result.readiness.blockers.length} blocker${result.readiness.blockers.length === 1 ? "" : "s"} open`
          : result.partial
            ? "Evidence incomplete"
            : "Blockers cleared",
    },
    {
      label: "Quote readiness",
      done: quoteReady,
      note: quoteReady ? "Ready to quote" : blockedCount > 0 ? `${blockedCount} claim blocked` : "Pending review",
    },
  ];

  return (
    <section
      aria-label="Milestone scope readiness gate"
      className="flex flex-col gap-3 rounded-2xl border border-[#e4d8d0] bg-[#f8efe7] p-4 shadow-[0_6px_20px_rgba(127,85,57,0.07)]"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {gates.map((gate, i) => (
          <div key={gate.label} className="br-gate relative flex items-center gap-2.5 rounded-xl border border-[#e4d8d0] bg-[#ffffff] px-3.5 py-2.5">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold br-mono",
                gate.done
                  ? "border-[#63371f] bg-[#63371f] text-[#fcfaf8]"
                  : i === 1 && !gate.done
                    ? "border-dotted border-[#8d4a24] bg-[#ffefd3] text-[#63371f]"
                    : "border-dashed border-[#c29b80] bg-[#f2effb] text-[#695951]",
              )}
            >
              {gate.done ? <ShieldCheck className="size-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#291913]">{gate.label}</p>
              <p className="truncate text-[11px] text-[#503e36]">{gate.note}</p>
            </div>
            {i < 2 && (
              <ArrowRight
                className="hidden size-3.5 shrink-0 text-[#c29b80] sm:block"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      {result.quoteGuidance.steps.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#e4d8d0] pt-2.5">
          <span className="mr-1 text-[11px] font-semibold text-[#503e36]">
            Resolve before quoting
          </span>
          {result.quoteGuidance.steps.slice(0, 5).map((step) => (
            <button
              key={step.findingId}
              type="button"
              onClick={() => onOpenEditor(step.findingId)}
              className="br-focus inline-flex items-center gap-1 rounded-full border border-dotted border-[#8d4a24] bg-[#ffefd3] px-2.5 py-0.5 text-[11px] font-medium text-[#291913] transition-colors hover:bg-[#f3cfaa]"
            >
              <AlertTriangle className="size-3 text-[#63371f]" aria-hidden="true" />
              <span>{formalTopicLabels[step.topic]}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

const statuses = [
  { key: "confirmed", label: "Confirmed", color: "#168777" },
  { key: "unclear", label: "Unclear", color: "#e39a32" },
  { key: "missing", label: "Missing", color: "#8865ca" },
  { key: "excluded", label: "Out of scope", color: "#a65b39" },
  { key: "blocked", label: "Blocked", color: "#c84b32" },
] as const;

type ChartStatus = typeof statuses[number]["key"];

export function ScopeInstruments({
  result, counts, onReview,
}: {
  result: Review | null;
  counts: Record<ChartStatus, number>;
  onReview: (topic: Topic | "", status: ChartStatus | "all") => void;
}) {
  const [highlight, setHighlight] = React.useState<ChartStatus | null>(null);
  if (!result) return null;

  const areas = result.dimensions.map(area => ({
    topic: area.topic,
    quotes: result.findings.filter(f => f.topic === area.topic && f.status !== "missing" && f.quote).length,
    open: area.pending.length,
    blocker: !area.resolved && result.quoteGuidance.steps.some(step => step.topic === area.topic),
  }));
  const peak = Math.max(1, ...areas.flatMap(area => [area.quotes, area.open]));
  const max = Math.ceil(peak / 4) * 4;
  const total = statuses.reduce((sum, s) => sum + counts[s.key], 0);
  const focused = statuses.find(s => s.key === highlight);
  const segments = statuses.map((s, i) => ({
    ...s, count: counts[s.key],
    start: statuses.slice(0, i).reduce((sum, item) => sum + counts[item.key], 0),
  }));

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[1.35fr_1fr]">
      <section aria-label="Scope by area" className="br-paper min-w-0 rounded-2xl p-4 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Scope by area</h2>
        <p className="mt-1 text-sm text-[#634e43]">Select an area to review its findings.</p>
        <div className="my-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium">
          <span className="flex items-center gap-2"><i className="h-2.5 w-4 rounded-sm br-quote-bar" />Cited quotes</span>
          <span className="flex items-center gap-2"><i className="h-2.5 w-4 rounded-sm br-open-bar" />Open items</span>
          <span className="flex items-center gap-1.5"><AlertTriangle className="size-3.5 text-[#a03f2d]" />Quote blocker</span>
        </div>
        <div className="grid grid-cols-[39%_1fr] gap-x-3 sm:grid-cols-[35%_1fr]">
          <div aria-hidden="true" className="col-start-2 mr-7 flex justify-between text-[11px] text-[#67564c] tabular-nums">
            {[0,1,2,3,4].map(i => <span key={i}>{max * i / 4}</span>)}
          </div>
          {areas.map(({topic, quotes, open, blocker}) => (
            <button type="button" key={topic} onClick={() => onReview(topic, "all")}
              aria-label={`${formalTopicLabels[topic]}, ${quotes} cited quotes, ${open} open items${blocker ? ", quote blocker" : ""}`}
              className="br-focus col-span-2 grid min-h-12 grid-cols-subgrid items-center rounded-md text-left hover:bg-[#fbf4ee]">
              <span className="flex items-center justify-between gap-1 py-2 text-xs font-medium sm:text-[13px]">
                {formalTopicLabels[topic]}
                {blocker && <AlertTriangle className="size-3.5 shrink-0 text-[#a03f2d]" aria-hidden="true" />}
              </span>
              <span className="relative mr-7 grid h-full content-center gap-1 border-x border-[#e5dad2]"
                style={{backgroundImage:"linear-gradient(to right, var(--border-stone) 1px, transparent 1px)",backgroundSize:"25% 100%"}}>
                {[quotes, open].map((value, i) => (
                  <span key={i} className={cn("relative h-2.5 rounded-r-sm", i ? "br-open-bar" : "br-quote-bar")}
                    style={{width: `${value / max * 100}%`}}>
                    <span className="absolute top-1/2 left-full ml-1.5 -translate-y-1/2 text-[11px] font-semibold tabular-nums">{value}</span>
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Finding status" className="br-paper flex min-w-0 flex-col rounded-2xl p-4 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Finding status</h2>
        <p className="mt-1 text-sm text-[#634e43]">Select a status to see the matching findings.</p>
        <div className="relative mx-auto my-4 size-48">
          <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90">
            <circle cx="60" cy="60" r="48" fill="none" stroke="#f1ebe6" strokeWidth="15" />
            {segments.filter(s => s.count).map(s => {
              const length = 100 * s.count / total;
              const gap = s.count === total ? 0 : Math.min(0.7, length / 4);
              return (
                <circle key={s.key} cx="60" cy="60" r="48" fill="none" pathLength="100"
                  stroke={s.color} strokeWidth={highlight === s.key ? 18 : 15}
                  strokeDasharray={`${length - gap} ${100 - length + gap}`} strokeDashoffset={-100 * s.start / total}
                  className="cursor-pointer transition-opacity" opacity={!highlight || highlight === s.key ? 1 : 0.4}
                  onMouseEnter={() => setHighlight(s.key)} onMouseLeave={() => setHighlight(null)}
                  onClick={() => onReview("", s.key)} />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-4xl font-semibold tracking-tight tabular-nums">{focused ? counts[focused.key] : total}</strong>
            <span className="mt-1 text-xs text-[#634e43]">{focused?.label ?? "Total findings"}</span>
          </div>
        </div>
        <div className="mt-auto divide-y divide-[#ede6e0]">
          {segments.map(s => (
            <button type="button" key={s.key} disabled={!s.count} onClick={() => onReview("", s.key)}
              onMouseEnter={() => setHighlight(s.key)} onMouseLeave={() => setHighlight(null)}
              onFocus={() => setHighlight(s.key)} onBlur={() => setHighlight(null)}
              className="br-focus flex min-h-9 w-full items-center gap-3 rounded-sm px-1 text-sm tabular-nums enabled:hover:bg-[#fbf4ee]">
              <span className="size-2.5 rounded-full" style={{backgroundColor:s.color}} />
              {s.label}
              <strong className="ml-auto font-semibold">{s.count}</strong>
              <span className="w-12 text-right text-xs text-[#634e43]">{total ? Math.round(100 * s.count / total) : 0}%</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
