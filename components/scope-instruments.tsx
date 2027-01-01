"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CircleDashed,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
} from "lucide-react";
import type { Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import {
  computeScopeMetrics,
  formatLineId,
  formalTopicLabels,
} from "@/lib/ui/signals";
import { LineBadge } from "./ui/badge";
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
      className="flex flex-col gap-3 rounded-2xl border border-[#D6CCC2] bg-[#EDE0D4] p-4 shadow-[0_6px_20px_rgba(127,85,57,0.07)]"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {gates.map((gate, i) => (
          <div key={gate.label} className="relative flex items-center gap-2.5 rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] px-3.5 py-2.5">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold br-mono",
                gate.done
                  ? "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]"
                  : i === 1 && !gate.done
                    ? "border-dotted border-[#9C6644] bg-[#E6CCB2] text-[#7F5539]"
                    : "border-dashed border-[#B08968] bg-[#EDEDE9] text-[#6E6158]",
              )}
            >
              {gate.done ? <ShieldCheck className="size-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#2C221B]">{gate.label}</p>
              <p className="truncate text-[11px] text-[#56483E]">{gate.note}</p>
            </div>
            {i < 2 && (
              <ArrowRight
                className="hidden size-3.5 shrink-0 text-[#B08968] sm:block"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      {result.quoteGuidance.steps.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#D6CCC2] pt-2.5">
          <span className="mr-1 text-[11px] font-semibold text-[#56483E]">
            Resolve before quoting
          </span>
          {result.quoteGuidance.steps.slice(0, 5).map((step) => (
            <button
              key={step.findingId}
              type="button"
              onClick={() => onOpenEditor(step.findingId)}
              className="br-focus inline-flex items-center gap-1 rounded-full border border-dotted border-[#9C6644] bg-[#E6CCB2] px-2.5 py-0.5 text-[11px] font-medium text-[#2C221B] transition-colors hover:bg-[#DDB892]"
            >
              <AlertTriangle className="size-3 text-[#7F5539]" aria-hidden="true" />
              <span>{formalTopicLabels[step.topic]}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ===== Main 4-Instrument Suite ===== */
export function ScopeInstruments({
  source,
  result,
  onInspectLine,
  onFilterTopic,
}: {
  source: string;
  result: Review | null;
  onInspectLine: (findingId: string) => void;
  onFilterTopic: (topic: Topic) => void;
}) {
  const [activeQuadrantItem, setActiveQuadrantItem] = React.useState<string>("");

  if (!result) return null;
  const { blockerIds, dealBreakerTopics } = computeScopeMetrics(source, result);

  // Compute risk matrix coordinates purely from real properties
  const matrixItems = [
    ...result.blockedClaims.map((b, i) => ({
      id: b.id,
      claim: b.claim,
      quote: b.quote,
      lineId: b.lineId,
      reason: b.blockedReason,
      x: 78 + ((i * 11) % 16), // High ambiguity
      y: 78 + ((i * 9) % 15), // High risk
      tone: "blocked" as const,
      inspectable: true,
    })),
    ...result.findings
      .filter((f) => f.status !== "missing")
      .map((f, i) => {
        const isBlocker = blockerIds.has(f.id) || dealBreakerTopics.has(f.topic);
        const isConfirmed = f.status === "confirmed";
        const isUnclear = f.status === "unclear";
        const isExcluded = f.status === "excluded";
        const x = isConfirmed
          ? 14 + ((i * 17) % 28)
          : isExcluded
            ? 24 + ((i * 19) % 22)
            : 60 + ((i * 13) % 30);
        const y = isBlocker
          ? isUnclear
            ? 66 + ((i * 11) % 24)
            : 54 + ((i * 9) % 20)
          : isExcluded
            ? 18 + ((i * 15) % 22)
            : 22 + ((i * 17) % 26);
        return {
          id: f.id,
          claim: f.claim,
          quote: f.quote ?? "",
          lineId: f.lineId,
          reason: f.reason,
          x,
          y,
          tone: f.status,
          inspectable: !!f.quote,
        };
      }),
  ];

  const activePoint = matrixItems.find((m) => m.id === activeQuadrantItem) ?? null;

  return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 2. 7-Dimension Architectural Scope Blueprint */}
        <section className="br-paper flex flex-col gap-4 rounded-2xl p-5 lg:col-span-7">
          <div>
            <h2 className="text-sm font-semibold text-[#2C221B]">
              Scope by area
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Select an area to review its findings.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {result.dimensions.map((d) => {
              const quoteCount = result.findings.filter(
                (f) => f.topic === d.topic && f.status !== "missing" && f.quote,
              ).length;
              const openCount = d.pending.length;
              const isDealBreaker = dealBreakerTopics.has(d.topic) && !d.resolved;
              const roomState = d.dismissed
                ? "excluded"
                : d.resolved
                  ? "confirmed"
                  : d.status === "ambiguous" || d.status === "partial"
                    ? "unclear"
                    : "missing";
              const Icon =
                roomState === "confirmed"
                  ? ShieldCheck
                  : roomState === "unclear"
                    ? HelpCircle
                    : roomState === "excluded"
                      ? MinusCircle
                      : CircleDashed;
              return (
                <button
                  key={d.topic}
                  type="button"
                  onClick={() => onFilterTopic(d.topic)}
                  className={cn(
                    "br-focus flex min-h-28 flex-col justify-between gap-2 rounded-xl p-3.5 text-left transition-transform duration-150 active:scale-[0.98]",
                    roomState === "confirmed" && "border border-solid border-[#7F5539] bg-[#EDE0D4]",
                    roomState === "unclear" && "border border-dotted border-[#9C6644] bg-[#E6CCB2]",
                    roomState === "excluded" && "border border-solid border-[#B08968] bg-[#D5BDAF]",
                    roomState === "missing" && "border border-dashed border-[#B08968] bg-[#EDEDE9]",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        roomState === "confirmed" ? "text-[#7F5539]" : roomState === "unclear" ? "text-[#9C6644]" : "text-[#56483E]",
                      )}
                      aria-hidden="true"
                    />
                    {isDealBreaker && (
                      <span
                        title="Contains unresolved blocker"
                        className="inline-flex items-center gap-0.5 rounded bg-[#E3D5CA] px-1.5 py-0.5 text-[9px] font-semibold text-[#7F5539]"
                      >
                        <AlertTriangle className="size-2.5" aria-hidden="true" />
                        Blocker
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#2C221B]">
                      {formalTopicLabels[d.topic]}
                    </p>
                    <p className="br-mono mt-1 text-[10px] text-[#56483E]">
                      {d.dismissed
                        ? "Not applicable"
                        : `${quoteCount} quote${quoteCount === 1 ? "" : "s"} · ${openCount} open`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Impact × Ambiguity Risk Matrix (2x2 Interactive Quadrant) */}
        <section className="br-paper flex flex-col gap-3 rounded-2xl p-5 lg:col-span-5">
          <div>
            <h2 className="text-sm font-semibold text-[#2C221B]">
              Risk and uncertainty
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Start with the items at the top right. Select a point to see the original message.
            </p>
          </div>
          <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[#D6CCC2] bg-[#F5EBE0]">
            {/* Quadrant fills */}
            <div className="grid size-full grid-cols-2 grid-rows-2">
              <div className="border-r border-b border-[#D6CCC2] bg-[#EDEDE9]/60 p-2 text-[10px] font-medium text-[#6E6158]">
                Verify Details
              </div>
              <div className="border-b border-[#D6CCC2] bg-[#E6CCB2]/65 p-2 text-right text-[10px] font-semibold text-[#7F5539]">
                Confirm Before Quoting
              </div>
              <div className="border-r border-[#D6CCC2] bg-[#FAF5EF] p-2 flex items-end text-[10px] font-medium text-[#6E6158]">
                Verified Baseline
              </div>
              <div className="bg-[#EDE0D4]/60 p-2 flex items-end justify-end text-[10px] font-medium text-[#56483E]">
                Clarify Later
              </div>
            </div>

            {/* Data pins */}
            {matrixItems.map((pt) => {
              const active = activeQuadrantItem === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onMouseEnter={() => setActiveQuadrantItem(pt.id)}
                  onFocus={() => setActiveQuadrantItem(pt.id)}
                  onClick={() => pt.inspectable && onInspectLine(pt.id)}
                  aria-label={`${pt.claim} (${formatLineId(pt.lineId)})`}
                  style={{ left: `${pt.x}%`, bottom: `${pt.y}%` }}
                  className={cn(
                    "br-focus absolute -translate-x-1/2 translate-y-1/2 rounded-full border transition-transform duration-150 hover:scale-125",
                    pt.tone === "blocked" || pt.tone === "unclear"
                      ? "size-3.5 border-[#F5EBE0] bg-[#7F5539]"
                      : pt.tone === "excluded"
                        ? "size-3 border-[#F5EBE0] bg-[#B08968]"
                        : "size-3 border-[#7F5539] bg-[#DDB892]",
                    active && "scale-125 ring-2 ring-[#9C6644]/50",
                  )}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#6E6158]">
            <span>← Exact Quote Verified</span>
            <span>Vague / Unresolved →</span>
          </div>
          {activePoint ? (
            <div className="rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <strong className="truncate text-[#2C221B]">{activePoint.claim}</strong>
                <LineBadge lineId={activePoint.lineId} />
              </div>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-[#56483E]">
                {activePoint.reason}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-[#6E6158]">
              Select a point to inspect the source.
            </p>
          )}
        </section>
      </div>
  );
}
