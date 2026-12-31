"use client";

import { useRef, useState } from "react";
import { Check, LoaderCircle, MessagesSquare, X } from "lucide-react";
import type { Review } from "@/lib/rules";
import { applyReply, replyTargets, type Suggestion } from "@/lib/workspace/reply";
import { LIMIT } from "@/lib/workspace/review";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

type Row = Suggestion & { decision?: "Approved" | "Rejected" };

export function Reply({ review, onApply }: { review: Review; onApply: (r: Review) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const approved = rows?.filter((r) => r.decision === "Approved").length ?? 0;

  async function match() {
    if (!text.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 58000);
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: text, targets: replyTargets(review) }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (request.current !== controller) return;
      if (!response.ok || !Array.isArray(data.suggestions)) {
        setError(data.error?.message || "Unable to reconcile this reply. Retry shortly.");
        return;
      }
      setRows(data.suggestions);
    } catch {
      if (request.current === controller) {
        setError(
          controller.signal.aborted
            ? "Reconciliation timed out. Retry or divide the client response into shorter segments."
            : "Unable to complete reply matching. Your submitted text remains preserved.",
        );
      }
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
    setRows((old) =>
      old?.map((r, i) => (i === index ? { ...r, decision: next ? "Approved" : "Rejected" } : r)),
    );
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => dialog.current?.showModal()}>
        <MessagesSquare aria-hidden="true" />
        <span>Reconcile Client Reply</span>
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="reply-title"
        className="w-[min(94vw,600px)]"
        onClose={() => {
          request.current?.abort();
          request.current = null;
          setText("");
          setBusy(false);
          setRows(undefined);
          setError("");
        }}
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Badge tone="indigo" className="self-start">
                Human Approval Required
              </Badge>
              <h2 id="reply-title" className="text-base font-semibold text-[#faf9f5]">
                Reconcile Client Correspondence
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close reply"
              onClick={() => dialog.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#98968e] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {!rows ? (
            <>
              <p className="text-xs leading-relaxed text-[#bbb9b1]">
                Gemini matches the client’s reply to open questions. Remove sensitive details first. You choose which changes to apply.
              </p>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reply" className="text-xs font-semibold text-[#eae7e0]">
                  Client Reply Text
                </label>
                <textarea
                  id="reply"
                  value={text}
                  disabled={busy}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Pickup only. Budget capped at ₹25,000. We will supply all photography…"
                  className="br-field-input min-h-32 resize-y"
                />
                <p className={text.length > LIMIT ? "text-xs text-[#fda4af]" : "text-[11px] text-[#98968e]"}>
                  <span className="br-mono">
                    {text.length} / {LIMIT}
                  </span>{" "}
                  characters · Verify numbered responses against the current question sequence.
                </p>
              </div>
              {error && (
                <p role="alert" className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-[#fda4af]">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-3">
                {busy && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      request.current?.abort();
                      request.current = null;
                      setBusy(false);
                      setError("Reconciliation cancelled. Your submitted text remains unchanged.");
                    }}
                  >
                    Cancel Matching
                  </Button>
                )}
                <Button
                  variant="primary"
                  disabled={busy || !text.trim() || text.length > LIMIT}
                  onClick={match}
                >
                  {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  <span>{busy ? "Matching Answers…" : "Match Answers"}</span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p role="status" className="text-xs text-[#d9d7cf]">
                {rows.length
                  ? `${approved} approved · Each approved item updates the working draft immediately.`
                  : "No matching project answers identified. Provide additional context or question wording and retry."}
              </p>
              <details className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-accent">
                  Original Client Reply
                </summary>
                <blockquote className="mt-2 whitespace-pre-wrap text-[#d9d7cf]">{text}</blockquote>
              </details>
              <div className="flex flex-col gap-3">
                {rows.map((row, i) => {
                  const next =
                    !row.decision && row.kind === "answer"
                      ? applyReply(review, row.id, row.answer)
                      : undefined;
                  const previous = review.dimensions
                    .flatMap((d) => [...d.agreed, ...d.excluded])
                    .find((f) => f.id === row.id);
                  const updated = next?.dimensions
                    .flatMap((d) => [...d.agreed, ...d.excluded])
                    .find((f) => f.id === row.id);
                  const hold =
                    row.kind === "conflict"
                      ? "This conflicts with the current scope. Check it with the client."
                      : row.kind === "unclear"
                        ? "Ambiguous response — request a concrete written specification."
                        : row.kind === "unmatched"
                          ? "Potential additional scope — confirm commercial and timeline impact before adding."
                          : !next && /^delivery-(area|fee)$/.test(row.id)
                            ? "Confirm delivery fulfilment prior to updating this dependent field."
                            : !next
                              ? "Cannot apply automatically to the active question queue. Review manually."
                              : "";
                  return (
                    <section
                      key={i}
                      className="flex flex-col gap-2.5 rounded-xl border border-white/[0.10] bg-[#121212] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#faf9f5]">{row.label}</h3>
                        {row.decision && (
                          <Badge tone={row.decision === "Approved" ? "confirmed" : "neutral"}>
                            {row.decision}
                          </Badge>
                        )}
                      </div>
                      <blockquote className="rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2 text-[#d9d7cf]">
                        “{row.quote}”
                      </blockquote>
                      {row.answer !== row.quote && (
                        <p className="text-accent">Selected option · {row.answer}</p>
                      )}
                      {!row.decision && (
                        <>
                          {(next || row.kind === "conflict") && (
                            <div className="flex flex-col gap-1 rounded-lg border border-accent/25 bg-accent/[0.08] p-3 text-[#eae7e0]">
                              <p>
                                <strong className="text-[#bbb9b1]">Current:</strong>{" "}
                                {previous?.text ?? "To be confirmed"}
                                {previous?.status === "excluded" && " (excluded)"}
                              </p>
                              <p>
                                <strong className="text-accent">
                                  {next ? "Proposed Update:" : "Conflicting Statement:"}
                                </strong>{" "}
                                {updated?.text ?? row.answer}
                              </p>
                              {next &&
                                review.checklist
                                  .filter((t) => !next.checklist.includes(t))
                                  .map((t) => (
                                    <p key={t} className="text-accent">
                                      Removes checklist item · {t}
                                    </p>
                                  ))}
                              {next &&
                                next.checklist
                                  .filter((t) => !review.checklist.includes(t))
                                  .map((t) => (
                                    <p key={t} className="text-accent">
                                      Adds checklist item · {t}
                                    </p>
                                  ))}
                            </div>
                          )}
                          {hold && <p className="text-accent">{hold}</p>}
                          {row.kind === "unmatched" && (
                            <blockquote className="rounded-lg border border-accent/25 bg-accent/[0.08] px-3 py-2 text-accent">
                              Suggested question: “Can you confirm whether ‘{row.quote}’ represents additional scope and review the schedule and fee impact?”
                            </blockquote>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {next && (
                              <Button variant="primary" size="sm" onClick={() => decide(i, next)}>
                                <Check aria-hidden="true" />
                                <span>Approve Update</span>
                              </Button>
                            )}
                            <Button variant="secondary" size="sm" onClick={() => decide(i)}>
                              Reject
                            </Button>
                          </div>
                        </>
                      )}
                    </section>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setText("");
                    setRows(undefined);
                  }}
                >
                  Reconcile Another Reply
                </Button>
                <Button variant="secondary" size="sm" onClick={() => dialog.current?.close()}>
                  Done
                </Button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
