"use client";

import * as React from "react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  ClipboardPaste,
  Coffee,
  LoaderCircle,
  MessagesSquare,
  Pencil,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import type { Finding } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { LIMIT } from "@/lib/workspace/review";
import {
  formatLineId,
  formalTopicLabels,
} from "@/lib/ui/signals";
import { Button } from "./ui/button";
import { LineBadge } from "./ui/badge";
import { cn } from "@/lib/ui/cn";

export interface IntakePreset {
  label: string;
  subtitle: string;
  expect: string;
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
  reply: replySlot,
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
  onLoadPreset: (value: string) => void;
  onAnalyze: () => void;
  onCancelAnalysis: () => void;
  onCancelEdit: () => void;
  onStartEdit: () => void;
  onClearHighlight: () => void;
  onSelectFromSource: (id: string) => void;
  reply: React.ReactNode;
  onClearDraft: () => void;
}) {
  const [dragOver, setDragOver] = React.useState(false);

  const activePreset = React.useMemo(
    () => presets.find((p) => p.text === (hasReview ? source : text)),
    [hasReview, presets, source, text],
  );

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
    if (busy || !ready || !file || !/\.(txt|md)$/i.test(file.name)) return;
    if (file.size > 100000) return;
    void file.text().then((content) => {
      if (content.trim() && !content.includes("\0")) {
        onReplaceText(content, content.split(/\r\n?|\n/).map(() => file.name));
      }
    });
  }

  return (
    <div className="br-paper flex min-w-0 flex-col overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9dcd2] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <MessagesSquare className="size-5 text-[#954c22]" aria-hidden="true" />
          <h2 className="font-semibold">Project intake</h2>
        </div>
        <Button variant="ghost" size="xs" disabled={busy || !ready || (!text && !result)} onClick={onClearDraft}>
          <Trash2 aria-hidden="true" /> Clear draft
        </Button>
      </div>
      <div className="flex flex-col gap-4 p-3 sm:p-5">
        {hasReview && result ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Client message</h3>
              <Button variant="secondary" size="xs" onClick={onStartEdit}>
                <Pencil aria-hidden="true" /> Edit request
              </Button>
            </div>
            {/* Wide-margin indexed markup paper */}
            <div
              tabIndex={0}
              aria-label="Original client request"
              className="br-focus max-h-64 w-full overflow-y-auto rounded-2xl rounded-tr-sm border border-[#d4bda5] bg-[#f7ebdf] p-3 lg:max-h-[46vh]"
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
                        ? "border-[#63371f] bg-[#ffefd3]/55"
                        : candidates.length > 0
                          ? "border-[#c29b80]/50"
                          : "border-transparent",
                    )}
                  >
                    <span className="br-mono mt-0.5 select-none text-[11px] font-semibold text-[#695951]">
                      {formatLineId(lineNum)}
                    </span>
                    <div className="min-w-0 break-words whitespace-pre-wrap text-[#291913]">
                      {origin && (
                        <span className="mr-2 inline-flex rounded border border-[#e4d8d0] bg-[#f8efe7] px-1.5 py-0.5 text-[10px] text-[#503e36]">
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
                              "br-pulse cursor-pointer rounded px-1 py-0.5 font-semibold text-[#291913]",
                              isBlocked
                                ? "border border-[#8d4a24] bg-[#f3e9e2]"
                                : exactHit.status === "excluded"
                                  ? "border border-[#c29b80] bg-[#e8edff]"
                                  : exactHit.status === "unclear"
                                    ? "border border-dotted border-[#8d4a24] bg-[#ffefd3]"
                                    : "border border-[#63371f] bg-[#f3cfaa]",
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
                              "br-focus inline rounded border-b px-0.5 text-left transition-colors hover:bg-[#ffefd3]",
                              singleHit.blocked
                                ? "border-[#8d4a24] bg-[#f3e9e2]/80"
                                : singleHit.status === "excluded"
                                  ? "border-[#c29b80] bg-[#e8edff]/70"
                                  : singleHit.status === "unclear"
                                    ? "border-dotted border-[#8d4a24] bg-[#ffefd3]/65"
                                    : "border-[#63371f] bg-[#f8efe7]",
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
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c29b80]/60 bg-[#f8efe7] px-3 py-2 text-xs">
                <span className="flex items-center gap-2" role="status">
                  <LineBadge lineId={inspected.lineId} />
                  <span className="font-medium text-[#291913]">
                    {isBlocked ? "Blocked for review" : formalTopicLabels[inspected.topic]}
                  </span>
                </span>
                <Button variant="ghost" size="xs" onClick={onClearHighlight}>
                  <X aria-hidden="true" />
                  <span>Clear highlight</span>
                </Button>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="rounded-2xl rounded-tl-sm bg-[#faf0e6] px-4 py-3 text-sm text-[#512d1d]" role="status">
                {result.mode === "local" || result.partial ? "I could only check part of this request. " : "I’ve reviewed the request. "}
                {result.questions.length ? result.questions[0].question : "Check the findings below before sharing your brief."}
              </div>
              {replySlot}
            </div>
          </>
        ) : (
          <>
            <p className="self-start rounded-2xl rounded-tl-sm bg-[#faf0e6] px-4 py-3 text-sm leading-relaxed text-[#512d1d]">
              {editing ? "Update the request and I’ll check it again." : "What did your client ask for? I’ll pull out the scope and flag anything that needs a follow-up."}
            </p>
            {presets.length > 0 && !editing && (
              <div className="flex flex-col gap-2" aria-label="Sample client requests">
                <span className="text-xs font-medium text-[#695951]">
                  Try an example
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {presets.map((p) => {
                    const Icon = presetIcons[p.icon];
                    const selected = activePreset?.label === p.label;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        aria-pressed={selected}
                        disabled={busy || !ready}
                        onClick={() => onLoadPreset(p.text)}
                        className={cn(
                          "br-focus flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-colors disabled:opacity-50",
                          selected
                            ? "border-[#63371f] bg-[#f8efe7]"
                            : "border-[#e4d8d0] bg-[#fffaf6] hover:border-[#c29b80] hover:bg-[#f8efe7]",
                        )}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#291913]">
                          <Icon className="size-3.5 shrink-0 text-[#954c22]" aria-hidden="true" />
                          <span className="truncate">{p.label}</span>
                        </span>
                        <span className="text-xs leading-snug text-[#503e36]">
                          {p.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col overflow-hidden rounded-2xl border bg-white focus-within:ring-2 focus-within:ring-[#63371f]",
                dragOver
                  ? "border-dashed border-[#63371f] bg-[#ffefd3]/50"
                  : error || oversize
                    ? "border-[#8d4a24]"
                    : "border-[#e4d8d0]",
              )}
            >
                <textarea
                  ref={inputRef}
                  aria-label="Client message"
                  disabled={!ready || busy}
                  value={text}
                  onChange={(e) => onReplaceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (text.trim() && !oversize && ready && !busy) onAnalyze();
                    }
                  }}
                  placeholder="Paste your client’s message or drop a text file here…"
                  className="min-h-28 w-full resize-y px-4 py-4 text-base leading-relaxed outline-none placeholder:text-[#776b60]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eaded1] bg-[#fffaf6] p-2">
                  <div className="flex flex-wrap items-center gap-1 max-sm:[&_button]:px-1.5">
                    <Button variant="ghost" size="xs" disabled={busy || !ready} onClick={onPaste}>
                      <ClipboardPaste aria-hidden="true" /> Paste
                    </Button>
                    {importSlot}
                  </div>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                    <span className="text-xs text-[#655347]">{text.length.toLocaleString("en-US")} / {LIMIT.toLocaleString("en-US")}</span>
                    {busy ? (
                      <Button variant="secondary" size="sm" onClick={onCancelAnalysis}>
                        <LoaderCircle className="animate-spin" aria-hidden="true" /> Cancel ({elapsed}s)
                      </Button>
                    ) : (
                      <Button size="sm" variant="primary" disabled={!text.trim() || !ready || oversize} onClick={onAnalyze}>
                        Analyze request <Send aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            {(error || oversize) && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#8d4a24] border-l-2 bg-[#f3e9e2] px-3.5 py-2.5 text-xs text-[#291913]"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#63371f]" aria-hidden="true" />
                <span>
                  {oversize ? "Shorten the request to 5,000 characters or fewer." : error}
                </span>
              </p>
            )}

            {editing && !busy && (
              <Button variant="ghost" size="sm" onClick={onCancelEdit}>
                Cancel and return to review
              </Button>
            )}

            <p className="text-center text-xs leading-relaxed text-[#695951]">
              Remove sensitive details before sending your message to AI.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
