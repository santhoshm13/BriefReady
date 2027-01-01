"use client";

import { useRef, useState } from "react";
import { Check, LoaderCircle, MessagesSquare, X } from "lucide-react";
import type { Review } from "@/lib/rules";
import { applyReply, replyTargets, type Suggestion } from "@/lib/workspace/reply";
import { LIMIT } from "@/lib/workspace/review";
import { Button } from "./ui/button";
import { Pill } from "./ui/badge";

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
        setError(data.error?.message || "Could not match this reply. Please retry.");
        return;
      }
      setRows(data.suggestions);
    } catch {
      if (request.current === controller) {
        setError(
          controller.signal.aborted
            ? "Matching timed out. Try again or split the message."
            : "Couldn’t finish matching. Your text is here to retry.",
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
        <span>Review client reply</span>
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="reply-title"
        className="w-[min(94vw,580px)]"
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
            <h2 id="reply-title" className="text-base font-semibold text-[#2C221B]">
              Client reply
            </h2>
            <button
              type="button"
              aria-label="Close reply"
              onClick={() => dialog.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          {!rows ? (
            <>
              <p className="text-xs leading-relaxed text-[#56483E]">
                Paste the client’s response. Gemini receives the reply, questions, and current scope. Remove sensitive details first.
              </p>
              <label htmlFor="reply" className="text-xs font-semibold text-[#2C221B]">
                Client’s message
              </label>
              <textarea
                id="reply"
                value={text}
                disabled={busy}
                onChange={(e) => setText(e.target.value)}
                placeholder="Pickup only. Our budget is ₹25,000. We’ll supply the photos…"
                className="br-field min-h-32 resize-y"
              />
              <p className="br-mono text-[11px] text-[#6E6158]">
                {text.length} / {LIMIT} characters
              </p>
              {error && (
                <p role="alert" className="text-xs text-[#7F5539]">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                {busy && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      request.current?.abort();
                      request.current = null;
                      setBusy(false);
                      setError("Matching cancelled. Your message is unchanged.");
                    }}
                  >
                    Cancel matching
                  </Button>
                )}
                <Button
                  variant="primary"
                  disabled={busy || !text.trim() || text.length > LIMIT}
                  onClick={match}
                >
                  {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  <span>{busy ? "Matching answers…" : "Match answers"}</span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p role="status" className="text-xs text-[#56483E]">
                {rows.length
                  ? `${approved} approved · Each approval updates the draft immediately.`
                  : "No project answers found."}
              </p>
              {rows.map((row, i) => {
                const next =
                  !row.decision && row.kind === "answer"
                    ? applyReply(review, row.id, row.answer)
                    : undefined;
                return (
                  <section
                    key={i}
                    className="flex flex-col gap-2 rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#2C221B]">{row.label}</strong>
                      {row.decision && <Pill tone="sandal">{row.decision}</Pill>}
                    </div>
                    <blockquote className="rounded-lg bg-[#EDE0D4] px-3 py-2 text-[#2C221B]">
                      “{row.quote}”
                    </blockquote>
                    {!row.decision && (
                      <div className="flex gap-2">
                        {next && (
                          <Button variant="primary" size="xs" onClick={() => decide(i, next)}>
                            <Check aria-hidden="true" />
                            <span>Approve</span>
                          </Button>
                        )}
                        <Button variant="secondary" size="xs" onClick={() => decide(i)}>
                          Reject
                        </Button>
                      </div>
                    )}
                  </section>
                );
              })}
              <div className="flex justify-between gap-2 border-t border-[#D6CCC2] pt-3">
                <Button variant="ghost" size="sm" onClick={() => { setText(""); setRows(undefined); }}>
                  Another reply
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
