"use client";

import * as React from "react";
import {
  ArrowRight,
  ClipboardPaste,
  LoaderCircle,
  Pencil,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import type { Finding } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { LIMIT } from "@/lib/workspace/review";
import { countVagueTerms, formatLineId, formalTopicLabels, splitVagueSegments } from "@/lib/ui/present";
import { Button } from "./ui/button";
import { Badge, LineBadge, StatusBadge } from "./ui/badge";
import { ConfidentialityAdvisory } from "./ui/explainability";
import { cn } from "@/lib/ui/cn";

function renderTextWithVagueMarkers(text: string) {
  return splitVagueSegments(text).map((seg, i) =>
    seg.vague ? (
      <span
        key={i}
        className="br-vague-word cursor-help"
        title="Ambiguous modifier — requires concrete specification"
      >
        {seg.text}
      </span>
    ) : (
      <React.Fragment key={i}>{seg.text}</React.Fragment>
    ),
  );
}

export function SourceViewer({
  text,
  source,
  result,
  hasReview,
  editing,
  busy,
  ready,
  oversize,
  error,
  deep,
  local,
  elapsed,
  selectedId,
  inspected,
  pulseKey,
  reviewOrigins,
  inputRef,
  importSlot,
  onReplaceText,
  onPaste,
  onAnalyze,
  onCancelAnalysis,
  onCancelEdit,
  onStartEdit,
  onModeChange,
  onClearHighlight,
  onSelectFromSource,
  onOpenAudit,
  onOpenEditor,
  onClearDraft,
  onFocusResults,
}: {
  text: string;
  source: string;
  result: Review | null;
  hasReview: boolean;
  editing: boolean;
  busy: boolean;
  ready: boolean;
  oversize: boolean;
  error: string;
  deep: boolean;
  local: boolean;
  elapsed: number;
  selectedId: string;
  inspected?: Finding;
  pulseKey: number;
  reviewOrigins?: string[];
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  importSlot: React.ReactNode;
  onReplaceText: (value: string, origins?: string[]) => void;
  onPaste: () => void;
  onAnalyze: () => void;
  onCancelAnalysis: () => void;
  onCancelEdit: () => void;
  onStartEdit: () => void;
  onModeChange: (mode: "ai" | "deep" | "local") => void;
  onClearHighlight: () => void;
  onSelectFromSource: (findingId: string) => void;
  onOpenAudit: () => void;
  onOpenEditor: (findingId: string) => void;
  onClearDraft: () => void;
  onFocusResults: () => void;
}) {
  const modeValue = local ? "local" : deep ? "deep" : "ai";
  const isBlocked = !!result?.blockedClaims.some((c) => c.id === selectedId);
  const vagueCount = hasReview ? countVagueTerms(source) : countVagueTerms(text);
  const pct = Math.min(100, Math.round((text.length / LIMIT) * 100));

  // Build map of lineId -> findings for bidirectional click-from-source highlighting
  const lineFindings = React.useMemo(() => {
    const map = new Map<number, Array<{ id: string; start: number; end: number; quote: string; status: Finding["status"]; blocked: boolean }>>();
    if (!result) return map;
    const lineStarts: number[] = [];
    let offset = 0;
    for (const part of source.split("\n")) {
      lineStarts.push(offset);
      offset += part.length + 1;
    }
    const push = (id: string, lineId: number, start: number, end: number, quote: string, status: Finding["status"], blocked: boolean) => {
      const ls = lineStarts[lineId - 1];
      if (ls === undefined || start < ls) return;
      const list = map.get(lineId) ?? [];
      list.push({ id, start: start - ls, end: end - ls, quote, status, blocked });
      map.set(lineId, list);
    };
    for (const f of result.findings) {
      if (f.status !== "missing" && f.lineId && f.start !== null && f.end !== null && f.quote) {
        push(f.id, f.lineId, f.start, f.end, f.quote, f.status, false);
      }
    }
    for (const b of result.blockedClaims) {
      if (b.lineId && b.quote) {
        const line = source.split("\n")[b.lineId - 1] ?? "";
        const idx = line.indexOf(b.quote);
        if (idx >= 0 && line.lastIndexOf(b.quote) === idx) {
          push(b.id, b.lineId, (lineStarts[b.lineId - 1] ?? 0) + idx, (lineStarts[b.lineId - 1] ?? 0) + idx + b.quote.length, b.quote, b.status, true);
        }
      }
    }
    return map;
  }, [result, source]);

  const activeStart =
    inspected?.start != null ? source.lastIndexOf("\n", inspected.start - 1) + 1 : 0;

  return (
    <div className="br-panel flex h-full min-w-0 flex-col rounded-2xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-blue-400/30 bg-blue-500/15 text-sky-300">
            <ScanSearch className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#F5F7FA]">
              Source Client Message
            </h2>
            <p className="truncate text-[11px] text-[#748096]">
              {hasReview
                ? `Read-only citation view · ${source.split("\n").length} indexed line${source.split("\n").length === 1 ? "" : "s"}`
                : "Submit correspondence for structured verification"}
            </p>
          </div>
        </div>
        {hasReview ? (
          <Button variant="secondary" size="xs" onClick={onStartEdit}>
            <Pencil aria-hidden="true" />
            <span>Revise Input</span>
          </Button>
        ) : (
          <Button variant="secondary" size="xs" disabled={busy || !ready} onClick={onPaste}>
            <ClipboardPaste aria-hidden="true" />
            <span>Paste</span>
          </Button>
        )}
      </div>

      {/* Body */}
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">
        {hasReview && result ? (
          <>
            {/* Legend / metadata strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A8B3C5]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={result.mode === "local" ? "unclear" : result.partial ? "unclear" : "sapphire"}>
                  {result.mode === "local"
                    ? "Local Matching · Limited Coverage"
                    : result.partial
                      ? "Gemini · Partial Verification"
                      : "Gemini · Source Verified"}
                </Badge>
                {result.telemetry && (
                  <span className="br-mono text-[#748096]">
                    {(result.telemetry.elapsedMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              {vagueCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#FCD34D]">
                  <span className="br-vague-word text-[11px] font-medium">Wavy underline</span>
                  <span className="br-mono text-[#A8B3C5]">({vagueCount} vague term{vagueCount === 1 ? "" : "s"})</span>
                </span>
              )}
            </div>

            {/* Line-numbered read-only evidence viewer */}
            <div
              tabIndex={0}
              aria-label="Original client request"
              className="br-focus max-h-[420px] min-h-48 overflow-y-auto rounded-xl border border-white/[0.10] bg-[#07090F] p-2.5"
            >
              {source.split("\n").map((line, i) => {
                const lineNum = i + 1;
                const origin = reviewOrigins?.[i];
                const exactHit =
                  inspected?.lineId === lineNum &&
                  inspected.start !== null &&
                  inspected.end !== null
                    ? inspected
                    : null;
                const candidates = lineFindings.get(lineNum) ?? [];
                const clickableHit = !exactHit && candidates.length === 1 ? candidates[0] : null;
                const markTone = isBlocked
                  ? "blocked"
                  : exactHit
                    ? exactHit.status
                    : "confirmed";

                return (
                  <div
                    key={lineNum}
                    data-line-id={lineNum}
                    className={cn(
                      "grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2 rounded-lg px-2 py-1.5 text-[13px] leading-relaxed transition-colors",
                      exactHit && "bg-blue-500/[0.08]",
                      !exactHit && candidates.length > 0 && "hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="br-mono mt-0.5 select-none text-[11px] font-medium text-[#748096]">
                      {formatLineId(lineNum)}
                    </span>
                    <div className="min-w-0 break-words whitespace-pre-wrap text-[#E2E8F0]">
                      {origin && (
                        <span className="mb-1 mr-2 inline-flex rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#A8B3C5]">
                          {origin}
                        </span>
                      )}
                      {exactHit ? (
                        <>
                          {renderTextWithVagueMarkers(line.slice(0, exactHit.start! - activeStart))}
                          <mark
                            key={`${selectedId}-${pulseKey}`}
                            onClick={() => onSelectFromSource(selectedId)}
                            className={cn(
                              "br-pulse-once cursor-pointer rounded px-1 py-0.5 font-semibold",
                              markTone === "confirmed" &&
                                "bg-sky-500/28 text-sky-100 ring-1 ring-sky-400/50",
                              markTone === "unclear" &&
                                "bg-amber-500/28 text-amber-100 ring-1 ring-amber-400/50",
                              markTone === "excluded" &&
                                "bg-violet-500/28 text-violet-100 ring-1 ring-violet-400/50",
                              markTone === "blocked" &&
                                "bg-rose-500/30 text-rose-100 ring-1 ring-rose-400/55",
                            )}
                          >
                            {exactHit.quote}
                          </mark>
                          {renderTextWithVagueMarkers(line.slice(exactHit.end! - activeStart))}
                        </>
                      ) : clickableHit ? (
                        <>
                          {renderTextWithVagueMarkers(line.slice(0, clickableHit.start))}
                          <button
                            type="button"
                            onClick={() => onSelectFromSource(clickableHit.id)}
                            className={cn(
                              "br-focus inline rounded border-b border-dashed px-0.5 text-left transition-colors",
                              clickableHit.blocked
                                ? "border-rose-400/70 bg-rose-500/12 text-rose-200 hover:bg-rose-500/22"
                                : clickableHit.status === "excluded"
                                  ? "border-violet-400/70 bg-violet-500/12 text-violet-200 hover:bg-violet-500/22"
                                  : clickableHit.status === "unclear"
                                    ? "border-amber-400/70 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22"
                                    : "border-sky-400/70 bg-sky-500/10 text-sky-200 hover:bg-sky-500/22",
                            )}
                            title="Click to inspect corresponding finding"
                          >
                            {clickableHit.quote}
                          </button>
                          {renderTextWithVagueMarkers(line.slice(clickableHit.end))}
                        </>
                      ) : candidates.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onSelectFromSource(candidates[0].id)}
                          className="br-focus inline w-full rounded text-left hover:text-sky-200"
                          title="Multiple cited phrases on this line — click to inspect first finding"
                        >
                          {renderTextWithVagueMarkers(line || " ")}
                        </button>
                      ) : (
                        renderTextWithVagueMarkers(line || " ")
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active highlight feedback strip */}
            {inspected ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-400/30 bg-blue-500/[0.10] px-3 py-2 text-xs">
                <div className="flex items-center gap-2" role="status">
                  <LineBadge lineId={inspected.lineId} tone={isBlocked ? "blocked" : inspected.status} />
                  <span className="text-[#E2E8F0]">
                    {isBlocked ? "Blocked for Review" : formalTopicLabels[inspected.topic]}
                  </span>
                </div>
                <Button variant="ghost" size="xs" onClick={onClearHighlight}>
                  <X aria-hidden="true" />
                  <span>Clear Highlight</span>
                </Button>
              </div>
            ) : (
              <p className="text-xs text-[#748096]">
                Select any citation in the right pane or any highlighted passage above to synchronize evidence focus.
              </p>
            )}

            <Button variant="secondary" size="sm" className="w-full lg:hidden" onClick={onFocusResults}>
              <span>View Analysis Results</span>
              <ArrowRight aria-hidden="true" />
            </Button>

            {/* Scope Coverage summary */}
            <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#11151E] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#F5F7FA]">
                  Seven-Dimension Coverage
                </h3>
                <span className="br-mono text-xs font-semibold text-sky-300">
                  {result.coverage} / 7
                </span>
              </div>
              <div className="flex gap-1.5" aria-hidden="true">
                {Object.keys(formalTopicLabels).map((topicKey) => {
                  const covered = result.findings.some(
                    (f) => f.topic === topicKey && f.status !== "missing",
                  );
                  return (
                    <span
                      key={topicKey}
                      className={cn(
                        "h-2 flex-1 rounded-full transition-colors",
                        covered
                          ? "bg-gradient-to-r from-blue-500 to-sky-400"
                          : "bg-white/[0.08]",
                      )}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <StatusBadge
                  status={
                    result.partial
                      ? "unclear"
                      : result.readiness.readyToQuote
                        ? "confirmed"
                        : "missing"
                  }
                  label={
                    result.partial
                      ? "Partial Evidence"
                      : result.readiness.readyToQuote
                        ? "Ready for Quotation"
                        : "Action Required"
                  }
                />
                <span className="br-mono text-[11px] text-[#A8B3C5]">
                  {result.readiness.resolved} of 7 settled
                </span>
              </div>

              {result.quoteGuidance.steps.length > 0 && (
                <details className="group rounded-lg border border-amber-400/25 bg-amber-500/[0.07] p-2.5 text-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-[#FCD34D]">
                    <span className="flex items-center gap-1.5">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      {result.quoteGuidance.steps.length} unresolved decision
                      {result.quoteGuidance.steps.length === 1 ? "" : "s"} before quoting
                    </span>
                    <ArrowRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
                  </summary>
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {result.quoteGuidance.steps.map((step) => (
                      <button
                        key={step.findingId}
                        type="button"
                        onClick={() => onOpenEditor(step.findingId)}
                        className="br-focus flex w-full items-start justify-between gap-2 rounded-lg border border-white/[0.08] bg-black/25 p-2.5 text-left transition-colors hover:border-blue-400/35 hover:bg-blue-500/10"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-[#F5F7FA]">
                            {step.question}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#A8B3C5]">
                            {step.reason}
                          </span>
                        </span>
                        <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </details>
              )}

              {result.warnings
                .filter(
                  (w) =>
                    !result.quoteGuidance.steps.some((s) => s.reason === w) &&
                    (w !== result.quoteGuidance.summary ||
                      !w.startsWith("Resolve before quoting")),
                )
                .map((w) => (
                  <p key={w} className="flex items-start gap-2 text-xs leading-relaxed text-[#FCD34D]">
                    <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{w}</span>
                  </p>
                ))}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="sapphire" size="sm" className="flex-1" onClick={onOpenAudit}>
                  <ShieldCheck aria-hidden="true" />
                  <span>Open Insights &amp; Audit</span>
                  {result.blockedClaims.length > 0 && (
                    <span className="br-mono rounded-full bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-[#FDA4AF]">
                      {result.blockedClaims.length} blocked
                    </span>
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={onClearDraft} aria-label="Clear local draft">
                  <Trash2 aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Clear</span>
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* File / Voice Import bar */}
            {importSlot}

            {/* Input Textarea */}
            <div
              className={cn(
                "flex flex-col rounded-xl border bg-[#07090F] transition-[border-color,box-shadow] duration-150 focus-within:border-blue-400/60 focus-within:shadow-[0_0_0_3px_rgba(59,130,246,0.16)]",
                error || oversize ? "border-rose-400/60" : "border-white/[0.11]",
              )}
            >
              <textarea
                ref={inputRef}
                aria-label="Client message"
                name="client-message"
                disabled={!ready || busy}
                value={text}
                onChange={(e) => onReplaceText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    onAnalyze();
                  }
                }}
                placeholder="Paste a client email, chat transcript, or project request…"
                className="min-h-48 w-full resize-y bg-transparent px-4 py-3.5 text-sm leading-relaxed text-[#F5F7FA] placeholder-[#6B768B] focus:outline-none sm:min-h-60"
              />
              {/* Length meter */}
              <div className="flex flex-col gap-2 border-t border-white/[0.06] px-4 py-2.5">
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width,background-color] duration-200",
                      oversize
                        ? "bg-rose-500"
                        : pct > 85
                          ? "bg-amber-400"
                          : "bg-gradient-to-r from-blue-500 to-indigo-500",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#748096]">
                  <span className="br-mono">
                    {text.length.toLocaleString("en-US")} / 5,000 characters
                    {vagueCount > 0 && (
                      <span className="ml-2 text-[#FCD34D]">
                        · {vagueCount} ambiguous modifier{vagueCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </span>
                  {text && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onReplaceText("")}
                      className="br-focus inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-[#A8B3C5] hover:bg-white/[0.06] hover:text-white"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Clear text
                    </button>
                  )}
                </div>
              </div>
            </div>

            {(error || oversize) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/[0.12] px-3.5 py-2.5 text-xs leading-relaxed text-[#FDA4AF]"
              >
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {oversize
                    ? "Shorten the request to 5,000 characters or fewer prior to analysis."
                    : error}
                </span>
              </div>
            )}

            {/* Analysis Mode Selector */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="br-analysis-mode"
                className="text-[11px] font-medium text-[#A8B3C5]"
              >
                Verification Mode
              </label>
              <select
                id="br-analysis-mode"
                aria-label="Analysis mode"
                disabled={busy || !ready}
                value={modeValue}
                onChange={(e) => onModeChange(e.target.value as "ai" | "deep" | "local")}
                className="br-field-input"
              >
                <option value="ai">Gemini · Verified Extraction</option>
                <option value="deep">Gemini · Second-Pass Audit</option>
                <option value="local">Local Matching · Limited Coverage</option>
              </select>
            </div>

            {/* Primary Analyze CTA */}
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                size="lg"
                disabled={busy || !ready || oversize}
                onClick={onAnalyze}
                className="w-full"
              >
                {busy ? (
                  <>
                    <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>Evaluating Request… ({elapsed}s)</span>
                  </>
                ) : (
                  <>
                    <Sparkles aria-hidden="true" />
                    <span>Analyze Message</span>
                    <ArrowRight aria-hidden="true" />
                  </>
                )}
              </Button>
              {busy && (
                <Button variant="ghost" size="sm" onClick={onCancelAnalysis}>
                  Cancel Analysis
                </Button>
              )}
              {editing && !busy && (
                <Button variant="ghost" size="sm" onClick={onCancelEdit}>
                  Cancel and Return to Active Review
                </Button>
              )}
            </div>

            <ConfidentialityAdvisory mode={modeValue} />
          </>
        )}
      </div>
    </div>
  );
}
