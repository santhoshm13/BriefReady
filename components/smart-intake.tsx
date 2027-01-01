"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseBusiness,
  ClipboardPaste,
  Coffee,
  Eye,
  FileUp,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Finding } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { LIMIT } from "@/lib/workspace/review";
import {
  formatLineId,
  formalTopicLabels,
  scanIntakeSignals,
  tokenizeSignals,
} from "@/lib/ui/signals";
import { Button } from "./ui/button";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
import { SegmentedControl } from "./ui/segmented-control";
import { cn } from "@/lib/ui/cn";

type SourceChannel = "auto" | "chat" | "email" | "notes";

export interface IntakePreset {
  label: string;
  subtitle: string;
  text: string;
  icon: "bakery" | "store" | "portfolio";
}

const presetIcons = {
  bakery: Coffee,
  store: ShoppingBag,
  portfolio: BriefcaseBusiness,
};

export function SmartIntake({
  text,
  source,
  result,
  hasReview,
  editing,
  busy,
  ready,
  oversize,
  error,
  elapsed,
  selectedId,
  inspected,
  pulseKey,
  reviewOrigins,
  presets,
  inputRef,
  importSlot,
  onReplaceText,
  onPaste,
  onLoadPreset,
  onAnalyze,
  onCancelAnalysis,
  onCancelEdit,
  onStartEdit,
  onClearHighlight,
  onSelectFromSource,
  onOpenInstruments,
  onOpenEditor,
  onClearDraft,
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
  elapsed: number;
  selectedId: string;
  inspected?: Finding;
  pulseKey: number;
  reviewOrigins?: string[];
  presets: readonly IntakePreset[];
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  importSlot: React.ReactNode;
  onReplaceText: (value: string, origins?: string[]) => void;
  onPaste: () => void;
  onLoadPreset: (text: string) => void;
  onAnalyze: () => void;
  onCancelAnalysis: () => void;
  onCancelEdit: () => void;
  onStartEdit: () => void;
  onClearHighlight: () => void;
  onSelectFromSource: (id: string) => void;
  onOpenInstruments: () => void;
  onOpenEditor: (id: string) => void;
  onClearDraft: () => void;
}) {
  const [channel, setChannel] = React.useState<SourceChannel>("auto");
  const [highlightInline, setHighlightInline] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);

  const signals = React.useMemo(() => scanIntakeSignals(text), [text]);
  const isBlocked = !!result?.blockedClaims.some((c) => c.id === selectedId);
  const activeStart =
    inspected?.start != null ? source.lastIndexOf("\n", inspected.start - 1) + 1 : 0;

  const lineFindings = React.useMemo(() => {
    const map = new Map<
      number,
      Array<{ id: string; start: number; end: number; quote: string; status: Finding["status"]; blocked: boolean }>
    >();
    if (!result) return map;
    const starts: number[] = [];
    let offset = 0;
    for (const part of source.split("\n")) {
      starts.push(offset);
      offset += part.length + 1;
    }
    const push = (
      id: string,
      lineId: number,
      start: number,
      end: number,
      quote: string,
      status: Finding["status"],
      blocked: boolean,
    ) => {
      const ls = starts[lineId - 1];
      if (ls === undefined || start < ls) return;
      const arr = map.get(lineId) ?? [];
      arr.push({ id, start: start - ls, end: end - ls, quote, status, blocked });
      map.set(lineId, arr);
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
          push(
            b.id,
            b.lineId,
            (starts[b.lineId - 1] ?? 0) + idx,
            (starts[b.lineId - 1] ?? 0) + idx + b.quote.length,
            b.quote,
            b.status,
            true,
          );
        }
      }
    }
    return map;
  }, [result, source]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file || !/\.(txt|md)$/i.test(file.name)) return;
    if (file.size > 100000) return;
    void file.text().then((content) => {
      if (content.trim() && !content.includes("\0")) {
        onReplaceText(content.slice(0, LIMIT), content.split(/\r\n?|\n/).map(() => file.name));
      }
    });
  }

  return (
    <div className="br-paper flex min-w-0 flex-col overflow-hidden rounded-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2] bg-[#EDE0D4] px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#2C221B]">
            {hasReview ? "Indexed Evidence Markup" : "Smart Message Intake Desk"}
          </h2>
          <p className="text-[11px] text-[#56483E]">
            {hasReview
              ? `${source.split("\n").length} indexed source line${source.split("\n").length === 1 ? "" : "s"} · Click quotes to sync`
              : "Paste, import, or drop a .txt / .md file for instant local signal inspection"}
          </p>
        </div>
        {hasReview ? (
          <Button variant="secondary" size="xs" onClick={onStartEdit}>
            <Pencil aria-hidden="true" />
            <span>Edit request</span>
          </Button>
        ) : (
          <Button variant="secondary" size="xs" disabled={busy || !ready} onClick={onPaste}>
            <ClipboardPaste aria-hidden="true" />
            <span>Paste</span>
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-4 p-5">
        {hasReview && result ? (
          <>
            {/* Mode metadata pill */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Pill tone={result.mode === "local" || result.partial ? "sandal" : "chestnut"}>
                {result.mode === "local"
                  ? "Local review · limited coverage"
                  : result.partial
                    ? "Gemini · partial verification"
                    : "Gemini · source verified"}
              </Pill>
              {result.telemetry && (
                <span className="br-mono text-[11px] text-[#6E6158]">
                  {(result.telemetry.elapsedMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>

            {/* Wide-margin indexed markup paper */}
            <div
              tabIndex={0}
              aria-label="Original client request"
              className="br-focus max-h-[430px] min-h-44 overflow-y-auto rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3"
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
                const singleHit = !exactHit && candidates.length === 1 ? candidates[0] : null;
                return (
                  <div
                    key={lineNum}
                    className={cn(
                      "grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2 rounded-lg border-l-2 px-2 py-1.5 text-[13.5px] leading-relaxed",
                      exactHit
                        ? "border-[#7F5539] bg-[#E6CCB2]/55"
                        : candidates.length > 0
                          ? "border-[#B08968]/50"
                          : "border-transparent",
                    )}
                  >
                    <span className="br-mono mt-0.5 select-none text-[11px] font-semibold text-[#6E6158]">
                      {formatLineId(lineNum)}
                    </span>
                    <div className="min-w-0 break-words whitespace-pre-wrap text-[#2C221B]">
                      {origin && (
                        <span className="mr-2 inline-flex rounded border border-[#D6CCC2] bg-[#EDE0D4] px-1.5 py-0.5 text-[10px] text-[#56483E]">
                          {origin}
                        </span>
                      )}
                      {exactHit ? (
                        <>
                          {line.slice(0, exactHit.start! - activeStart)}
                          <mark
                            key={`${selectedId}-${pulseKey}`}
                            onClick={() => onSelectFromSource(selectedId)}
                            className={cn(
                              "br-pulse cursor-pointer rounded px-1 py-0.5 font-semibold text-[#2C221B]",
                              isBlocked
                                ? "border border-[#9C6644] bg-[#E3D5CA]"
                                : exactHit.status === "excluded"
                                  ? "border border-[#B08968] bg-[#D5BDAF]"
                                  : exactHit.status === "unclear"
                                    ? "border border-dotted border-[#9C6644] bg-[#E6CCB2]"
                                    : "border border-[#7F5539] bg-[#DDB892]",
                            )}
                          >
                            {exactHit.quote}
                          </mark>
                          {line.slice(exactHit.end! - activeStart)}
                        </>
                      ) : singleHit ? (
                        <>
                          {line.slice(0, singleHit.start)}
                          <button
                            type="button"
                            onClick={() => onSelectFromSource(singleHit.id)}
                            className={cn(
                              "br-focus inline rounded border-b px-0.5 text-left transition-colors hover:bg-[#E6CCB2]",
                              singleHit.blocked
                                ? "border-[#9C6644] bg-[#E3D5CA]/80"
                                : singleHit.status === "excluded"
                                  ? "border-[#B08968] bg-[#D5BDAF]/70"
                                  : singleHit.status === "unclear"
                                    ? "border-dotted border-[#9C6644] bg-[#E6CCB2]/65"
                                    : "border-[#7F5539] bg-[#EDE0D4]",
                            )}
                          >
                            {singleHit.quote}
                          </button>
                          {line.slice(singleHit.end)}
                        </>
                      ) : (
                        line || " "
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {inspected ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B08968]/60 bg-[#EDE0D4] px-3 py-2 text-xs">
                <span className="flex items-center gap-2" role="status">
                  <LineBadge lineId={inspected.lineId} />
                  <span className="font-medium text-[#2C221B]">
                    {isBlocked ? "Blocked for review" : formalTopicLabels[inspected.topic]}
                  </span>
                </span>
                <Button variant="ghost" size="xs" onClick={onClearHighlight}>
                  <X aria-hidden="true" />
                  <span>Clear highlight</span>
                </Button>
              </div>
            ) : (
              <p className="text-xs text-[#6E6158]">
                Select a citation in the review or click any marked phrase above to synchronize highlights.
              </p>
            )}

            {/* Compact Coverage & Readiness block */}
            <div className="flex flex-col gap-3 rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#2C221B]">Scope coverage</h3>
                <span className="br-mono text-xs font-semibold text-[#7F5539]">
                  {result.coverage} of 7 areas
                </span>
              </div>
              <div className="flex gap-1.5" aria-hidden="true">
                {Object.keys(formalTopicLabels).map((t) => {
                  const filled = result.findings.some((f) => f.topic === t && f.status !== "missing");
                  return (
                    <span
                      key={t}
                      className={cn(
                        "h-2 flex-1 rounded-full border",
                        filled
                          ? "border-[#7F5539] bg-[#7F5539]"
                          : "border-[#D6CCC2] bg-[#F5EBE0]",
                      )}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge
                  status={
                    result.partial
                      ? "unclear"
                      : result.readiness.readyToQuote
                        ? "confirmed"
                        : "blocked"
                  }
                  label={
                    result.partial
                      ? "Partial evidence"
                      : result.readiness.readyToQuote
                        ? "Quote-Ready"
                        : "Clarification pending"
                  }
                />
                <span className="br-mono text-[11px] text-[#56483E]">
                  {result.readiness.resolved} of 7 settled
                </span>
              </div>

              {result.quoteGuidance.steps.length > 0 && (
                <details className="rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] p-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-[#2C221B]">
                    {result.quoteGuidance.steps.length} decision
                    {result.quoteGuidance.steps.length === 1 ? "" : "s"} before quoting
                  </summary>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {result.quoteGuidance.steps.map((step) => (
                      <button
                        key={step.findingId}
                        type="button"
                        onClick={() => onOpenEditor(step.findingId)}
                        className="br-focus flex w-full items-start justify-between gap-2 rounded-lg border border-[#D6CCC2] bg-[#FAF5EF] p-2.5 text-left transition-colors hover:border-[#7F5539]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-[#2C221B]">{step.question}</span>
                          <span className="mt-0.5 block text-[11px] text-[#56483E]">{step.reason}</span>
                        </span>
                        <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-[#7F5539]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </details>
              )}

              {result.warnings
                .filter(
                  (w) =>
                    !result.quoteGuidance.steps.some((s) => s.reason === w) &&
                    (w !== result.quoteGuidance.summary || !w.startsWith("Resolve before quoting")),
                )
                .map((w) => (
                  <p key={w} className="flex items-start gap-2 text-xs text-[#7F5539]">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{w}</span>
                  </p>
                ))}

              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={onOpenInstruments}>
                  <ShieldCheck aria-hidden="true" />
                  <span>View verification audit</span>
                  {result.blockedClaims.length > 0 && (
                    <span className="br-mono rounded-full bg-[#E3D5CA] px-1.5 py-0.5 text-[10px] text-[#7F5539]">
                      {result.blockedClaims.length} blocked
                    </span>
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={onClearDraft}>
                  <Trash2 aria-hidden="true" />
                  <span>Clear draft</span>
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Source channel switcher (presentation preview only — raw text untouched) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl<SourceChannel>
                id="intake-channel"
                ariaLabel="Source message format preview"
                size="sm"
                value={channel}
                onChange={setChannel}
                options={[
                  { value: "auto", label: "Auto-Detect" },
                  { value: "chat", label: "WhatsApp / Chat" },
                  { value: "email", label: "Email Thread" },
                  { value: "notes", label: "Meeting Notes" },
                ]}
              />
              {importSlot}
            </div>

            {/* Editor with optional inline proofreader signal overlay */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border bg-[#F5EBE0] transition-[border-color,box-shadow] duration-150 focus-within:border-[#7F5539] focus-within:shadow-[0_0_0_3px_rgba(127,85,57,0.14)]",
                dragOver
                  ? "border-dashed border-[#7F5539] bg-[#E6CCB2]/50"
                  : error || oversize
                    ? "border-[#9C6644]"
                    : "border-[#D6CCC2]",
              )}
            >
              {highlightInline && text ? (
                <div className="min-h-48 max-h-80 overflow-y-auto px-4 py-3.5 text-sm leading-relaxed text-[#2C221B]">
                  {text.split("\n").map((line, i) => (
                    <p key={i} className="flex items-start gap-2.5">
                      <LineBadge lineId={i + 1} className="mt-1" />
                      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">
                        {tokenizeSignals(line).map((tok, k) =>
                          tok.kind === "plain" ? (
                            <React.Fragment key={k}>{tok.text}</React.Fragment>
                          ) : (
                            <span
                              key={k}
                              className={cn(
                                tok.kind === "vague" && "br-sig-vague",
                                tok.kind === "neg" && "br-sig-neg",
                                tok.kind === "fact" && "br-sig-fact",
                              )}
                              title={
                                tok.kind === "vague"
                                  ? "Vague modifier detected"
                                  : tok.kind === "neg"
                                    ? "Negation or deferral marker"
                                    : "Date, number, or currency signal"
                              }
                            >
                              {tok.text}
                            </span>
                          ),
                        )}
                      </span>
                    </p>
                  ))}
                </div>
              ) : (
                <textarea
                  ref={inputRef}
                  aria-label="Client message"
                  disabled={!ready || busy}
                  value={text}
                  onChange={(e) => onReplaceText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      onAnalyze();
                    }
                  }}
                  placeholder={
                    channel === "email"
                      ? "Paste the client email thread here, or drop a .txt / .md file…"
                      : channel === "notes"
                        ? "Paste meeting notes or call transcript lines here…"
                        : "Paste a client email, chat message, or project request here…"
                  }
                  className="min-h-48 w-full resize-y bg-transparent px-4 py-3.5 text-sm leading-relaxed text-[#2C221B] placeholder-[#827368] focus:outline-none sm:min-h-56"
                />
              )}

              {/* Live Pre-Analysis X-Ray Strip */}
              <div className="flex flex-col gap-2 border-t border-[#D6CCC2] bg-[#EDE0D4] px-3.5 py-2.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[#56483E]">
                    <span className="br-mono font-medium">
                      {signals.chars.toLocaleString("en-US")} / 5,000
                    </span>
                    <span className="br-mono">
                      {signals.lines} line{signals.lines === 1 ? "" : "s"} · {signals.words} word
                      {signals.words === 1 ? "" : "s"}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        signals.lengthState === "over" || signals.lengthState === "short"
                          ? "border-[#9C6644] bg-[#E3D5CA] text-[#7F5539]"
                          : signals.lengthState === "optimal"
                            ? "border-[#7F5539]/50 bg-[#F5EBE0] text-[#2C221B]"
                            : "border-[#D6CCC2] bg-[#EDEDE9] text-[#6E6158]",
                      )}
                    >
                      {signals.lengthLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {text && (
                      <button
                        type="button"
                        aria-pressed={highlightInline}
                        onClick={() => setHighlightInline((v) => !v)}
                        className={cn(
                          "br-focus inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium transition-colors",
                          highlightInline
                            ? "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]"
                            : "border-[#D6CCC2] bg-[#FAF5EF] text-[#56483E] hover:border-[#B08968]",
                        )}
                      >
                        <Eye className="size-3" aria-hidden="true" />
                        <span>Highlight Signals Inline</span>
                      </button>
                    )}
                    {text && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setHighlightInline(false);
                          onReplaceText("");
                        }}
                        className="br-focus inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[#56483E] hover:bg-[#E3D5CA] hover:text-[#2C221B]"
                      >
                        <X className="size-3" aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Radar Chips (zero API cost) */}
                {(signals.vagueTerms.length > 0 ||
                  signals.negationTerms.length > 0 ||
                  signals.factTerms.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[#D6CCC2]/80 pt-2">
                    {signals.vagueTerms.map((term) => (
                      <span
                        key={"v-" + term}
                        className="br-sig-vague text-[10px] font-medium text-[#2C221B]"
                        title="Vague modifier — likely needs clarification"
                      >
                        Vague: “{term}”
                      </span>
                    ))}
                    {signals.negationTerms.map((term) => (
                      <span
                        key={"n-" + term}
                        className="br-sig-neg text-[10px] font-medium text-[#2C221B]"
                        title="Negation or deferral phrase"
                      >
                        Exclusion: “{term}”
                      </span>
                    ))}
                    {signals.factTerms.map((term) => (
                      <span
                        key={"f-" + term}
                        className="br-sig-fact text-[10px] font-medium text-[#2C221B]"
                        title="Date, quantity, or currency signal"
                      >
                        Signal: {term}
                      </span>
                    ))}
                  </div>
                )}

                {dragOver && (
                  <p className="flex items-center gap-1.5 font-medium text-[#7F5539]">
                    <FileUp className="size-3.5" aria-hidden="true" />
                    Release to load .txt or .md text locally
                  </p>
                )}
              </div>
            </div>

            {(error || oversize) && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#9C6644] border-l-2 bg-[#E3D5CA] px-3.5 py-2.5 text-xs text-[#2C221B]"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
                <span>
                  {oversize ? "Shorten the request to 5,000 characters or fewer." : error}
                </span>
              </p>
            )}

            {/* Inline Starter Scenario Tray */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-[#56483E]">
                Try a starter scenario
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {presets.map((p) => {
                  const Icon = presetIcons[p.icon];
                  return (
                    <button
                      key={p.label}
                      type="button"
                      disabled={busy || !ready}
                      onClick={() => {
                        setHighlightInline(false);
                        onLoadPreset(p.text);
                      }}
                      className="br-focus flex flex-col gap-1 rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3 text-left transition-colors hover:border-[#7F5539] hover:bg-[#EDE0D4] disabled:opacity-50"
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#2C221B]">
                        <Icon className="size-3.5 shrink-0 text-[#7F5539]" aria-hidden="true" />
                        <span className="truncate">{p.label}</span>
                      </span>
                      <span className="line-clamp-2 text-[10.5px] leading-snug text-[#56483E]">
                        {p.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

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
                  <span>Analyzing request… ({elapsed}s)</span>
                </>
              ) : (
                <>
                  <Sparkles aria-hidden="true" />
                  <span>Analyze request</span>
                  <ArrowRight aria-hidden="true" />
                </>
              )}
            </Button>
            {busy && (
              <Button variant="ghost" size="sm" onClick={onCancelAnalysis}>
                Cancel analysis
              </Button>
            )}
            {editing && !busy && (
              <Button variant="ghost" size="sm" onClick={onCancelEdit}>
                Cancel and return to review
              </Button>
            )}

            <p className="text-center text-[11px] leading-relaxed text-[#6E6158]">
              Gemini will process this request. Remove passwords, NDAs, and sensitive details first.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
