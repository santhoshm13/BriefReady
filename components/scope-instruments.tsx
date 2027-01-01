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
import type { Status, Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import {
  computeScopeMetrics,
  formatLineId,
  formalTopicLabels,
  ruleLabelForBlocked,
} from "@/lib/ui/signals";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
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
      label: "Intake Parsed",
      done: intakeParsed,
      note: `${result.coverage} of 7 areas cited`,
    },
    {
      label: "Deal-Breakers Cleared",
      done: dealBreakersCleared,
      note:
        result.readiness.blockers.length > 0
          ? `${result.readiness.blockers.length} blocker${result.readiness.blockers.length === 1 ? "" : "s"} open`
          : result.partial
            ? "Evidence incomplete"
            : "Blockers cleared",
    },
    {
      label: "Quote-Ready",
      done: quoteReady,
      note: quoteReady ? "Human check complete" : blockedCount > 0 ? `${blockedCount} claim blocked` : "Pending review",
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
            To unlock quotation:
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
  const [selectedFlowStage, setSelectedFlowStage] = React.useState<"all" | Status | "blocked">("all");
  const [activeQuadrantItem, setActiveQuadrantItem] = React.useState<string>("");

  if (!result) {
    return (
      <div className="br-paper br-paper-grid rounded-2xl p-8 text-center">
        <h2 className="text-base font-semibold text-[#2C221B]">
          Evidence-First Scope Instruments
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#56483E]">
          Analyze a client message to populate the Proof-Trace Lineage Flow, Seven-Dimension Architectural Blueprint, Impact × Ambiguity Risk Matrix, and Guardrail Intercept Board.
        </p>
      </div>
    );
  }

  const { audit, blockerIds, dealBreakerTopics } = computeScopeMetrics(source, result);
  const lineCount = source.split("\n").length;
  const extractedCount = audit.total;
  const confirmedCount = result.dimensions.reduce((s, d) => s + d.agreed.length, 0);
  const unclearCount = result.findings.filter((f) => f.status === "unclear").length;
  const excludedCount = result.dimensions.reduce((s, d) => s + d.excluded.length, 0);
  const blockedCount = result.blockedClaims.length;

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

  const flowSamples = audit.rows.filter(({ item, blockedReason }) => {
    if (selectedFlowStage === "all") return true;
    if (selectedFlowStage === "blocked") return !!blockedReason;
    return !blockedReason && item.status === selectedFlowStage;
  });

  // Guardrail intercept board items: blocked claims + exclusions + conflicts
  const intercepts = [
    ...result.blockedClaims.map((b) => ({
      id: b.id,
      raw: b.quote,
      lineId: b.lineId,
      rule: ruleLabelForBlocked(b.blockedReason),
      outcome: `Blocked for Review — ${b.blockedReason}`,
      status: "blocked" as const,
      inspectable: true,
    })),
    ...result.findings
      .filter((f) => f.status === "excluded" && f.quote)
      .map((f) => ({
        id: f.id,
        raw: f.quote!,
        lineId: f.lineId,
        rule: "Negation / Deferral Guard",
        outcome: `Moved to Out of Scope / Later — omitted from checklist`,
        status: "excluded" as const,
        inspectable: true,
      })),
    ...result.conflicts.map((c) => ({
      id: c.findingId,
      raw: c.reason,
      lineId: null as number | null,
      rule: "Conflict Reconciliation Gate",
      outcome: "Held pending explicit client confirmation",
      status: "blocked" as const,
      inspectable: false,
    })),
  ];

  return (
    <div className="flex flex-col gap-5" data-slot="scope-instruments">
      {/* 1. Proof-Trace Lineage Flow */}
      <section className="br-paper flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#2C221B]">
              1. Proof-Trace Lineage Flow
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Traces submitted lines through deterministic verification into final scope dispositions. Select a disposition node to filter cited phrases.
            </p>
          </div>
          <span className="br-mono text-[11px] font-medium text-[#6E6158]">
            {audit.matched}/{audit.total} quotes matched verbatim
          </span>
        </div>

        {/* Horizontal Sankey-style flow diagram */}
        <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.4fr]">
          <div className="rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3.5 text-center">
            <span className="br-mono block text-xl font-semibold text-[#2C221B]">{lineCount}</span>
            <span className="text-[11px] font-medium text-[#56483E]">Source Lines</span>
            <span className="br-mono block text-[10px] text-[#6E6158]">
              S1–S{lineCount}
            </span>
          </div>
          <ArrowRight className="mx-auto hidden size-4 text-[#B08968] lg:block" aria-hidden="true" />
          <div className="rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] p-3.5 text-center">
            <span className="br-mono block text-xl font-semibold text-[#2C221B]">{extractedCount}</span>
            <span className="text-[11px] font-medium text-[#56483E]">Extracted Claims</span>
            <span className="block text-[10px] text-[#6E6158]">Schema-constrained</span>
          </div>
          <ArrowRight className="mx-auto hidden size-4 text-[#B08968] lg:block" aria-hidden="true" />
          <div className="rounded-xl border border-[#7F5539] bg-[#E3D5CA] p-3.5 text-center">
            <span className="br-mono block text-xl font-semibold text-[#7F5539]">
              {audit.matched}/{audit.total}
            </span>
            <span className="text-[11px] font-semibold text-[#2C221B]">Verification Gate</span>
            <span className="block text-[10px] text-[#56483E]">Offsets, negation, clashes</span>
          </div>
          <ArrowRight className="mx-auto hidden size-4 text-[#B08968] lg:block" aria-hidden="true" />
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["confirmed", "Confirmed", confirmedCount],
                ["unclear", "Unclear", unclearCount],
                ["excluded", "Out of Scope", excludedCount],
                ["blocked", "Blocked", blockedCount],
              ] as const
            ).map(([key, label, count]) => {
              const active = selectedFlowStage === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedFlowStage(active ? "all" : key)}
                  className={cn(
                    "br-focus flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                    active
                      ? "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]"
                      : key === "confirmed"
                        ? "border-[#7F5539] bg-[#EDE0D4] text-[#2C221B]"
                        : key === "unclear"
                          ? "border-dotted border-[#9C6644] bg-[#E6CCB2] text-[#2C221B]"
                          : key === "excluded"
                            ? "border-[#B08968] bg-[#D5BDAF] text-[#2C221B]"
                            : "border-[#9C6644] border-l-2 bg-[#E3D5CA] text-[#2C221B]",
                  )}
                >
                  <span className="truncate font-medium">{label}</span>
                  <span className="br-mono font-semibold">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtered quote trace */}
        {flowSamples.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-[#D6CCC2] pt-3">
            {flowSamples.map(({ item, evidence, blockedReason }) => (
              <button
                key={item.id}
                type="button"
                disabled={!evidence}
                onClick={() => evidence && onInspectLine(item.id)}
                className="br-focus inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#D6CCC2] bg-[#F5EBE0] px-2.5 py-1.5 text-left text-[11px] text-[#2C221B] transition-colors hover:border-[#7F5539] disabled:opacity-60"
              >
                <LineBadge lineId={item.lineId} />
                <span className="max-w-56 truncate">
                  {blockedReason ? `[Blocked] ${item.claim}` : `“${item.quote}”`}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 2. 7-Dimension Architectural Scope Blueprint */}
        <section className="br-paper flex flex-col gap-4 rounded-2xl p-5 lg:col-span-7">
          <div>
            <h2 className="text-sm font-semibold text-[#2C221B]">
              2. Seven-Dimension Scope Blueprint
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Architectural view of all seven project areas. Select any room to filter findings straight to that dimension.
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
              3. Impact × Ambiguity Risk Matrix
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Upper-right quadrant marks high-risk, unverified items to confirm prior to quoting.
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
              Hover any plotted marker for rationale, or click to jump straight to its source line.
            </p>
          )}
        </section>
      </div>

      {/* 4. Deterministic Guardrail Intercept Board */}
      <section className="br-paper flex flex-col gap-3 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#2C221B]">
              4. Deterministic Guardrail Intercept Board
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Every exclusion, clash, or unsupported claim intercepted by plain verification code: Raw Phrase → Rule Triggered → Safe Outcome.
            </p>
          </div>
          <Pill tone={intercepts.length ? "sandal" : "neutral"}>
            <span className="br-mono">{intercepts.length}</span> intercepted
          </Pill>
        </div>

        {intercepts.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-[#7F5539] bg-[#EDE0D4] px-4 py-3 text-xs text-[#2C221B]">
            <ShieldCheck className="size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
            <span>No claims required downgrade — all verified quotes passed deterministic checks.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {intercepts.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[#9C6644]/50 border-l-2 bg-[#E3D5CA] p-3.5 text-xs md:grid-cols-[1.2fr_auto_1fr_auto_1.2fr]"
              >
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#6E6158]">
                    Raw Phrase
                  </span>
                  <div className="flex items-start gap-1.5">
                    {item.lineId && <LineBadge lineId={item.lineId} className="mt-0.5" />}
                    <button
                      type="button"
                      disabled={!item.inspectable}
                      onClick={() => item.inspectable && onInspectLine(item.id)}
                      className="br-focus text-left font-medium text-[#2C221B] hover:underline disabled:cursor-default disabled:no-underline"
                    >
                      “{item.raw}”
                    </button>
                  </div>
                </div>
                <ArrowRight className="hidden size-3.5 text-[#7F5539] md:block" aria-hidden="true" />
                <div>
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#6E6158]">
                    Rule Triggered
                  </span>
                  <span className="br-mono inline-block rounded border border-[#B08968] bg-[#FAF5EF] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                    {item.rule}
                  </span>
                </div>
                <ArrowRight className="hidden size-3.5 text-[#7F5539] md:block" aria-hidden="true" />
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge status={item.status} />
                  <span className="text-[11px] leading-snug text-[#56483E]">{item.outcome}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
