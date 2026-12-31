"use client";

import * as React from "react";
import {
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Mail,
  MessageSquare,
  MessagesSquare,
  ShieldAlert,
} from "lucide-react";
import type { ClientQuestion } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { formatQuestions } from "@/lib/outputs";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { SegmentedControl } from "./ui/segmented-control";
import { CopyButton } from "./ui/copy-button";
import { Reply } from "./reply";
import { cn } from "@/lib/ui/cn";

type Channel = NonNullable<Parameters<typeof formatQuestions>[1]>;

export function ClarificationsView({
  result,
  channel,
  onChannelChange,
  onOpenEditor,
  onApplyReply,
}: {
  result: Review | null;
  channel: Channel;
  onChannelChange: (c: Channel) => void;
  onOpenEditor: (findingId: string) => void;
  onApplyReply: (next: Review) => void;
}) {
  const [selectedOptions, setSelectedOptions] = React.useState<Record<string, string>>({});

  if (!result) {
    return (
      <Card surface="obsidian" className="p-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-[#FCD34D]">
            <MessagesSquare className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold text-[#F5F7FA]">
            Client Clarification Queue
          </h2>
          <p className="text-sm leading-relaxed text-[#A8B3C5]">
            Analyze a client message to assemble 5–7 prioritized inquiries split into Critical Blockers and Scope Clarifications, formatted for instant copy.
          </p>
        </div>
      </Card>
    );
  }

  const blockers = result.questions.filter((q) => q.priority === "blocker");
  const scopeItems = result.questions.filter((q) => q.priority !== "blocker");
  const formatted = formatQuestions(result.questions, channel);
  const copyLabel =
    channel === "email"
      ? "Copy Formal Email"
      : channel === "slack"
        ? "Copy for Slack"
        : channel === "plain"
          ? "Copy Plain Text"
          : "Copy for WhatsApp";

  function renderQuestionCard(q: ClientQuestion, index: number) {
    const isBlocker = q.priority === "blocker";
    const chosen = selectedOptions[q.findingId];
    return (
      <article
        key={q.findingId}
        className={cn(
          "flex flex-col gap-3 rounded-2xl border p-4 transition-colors",
          isBlocker
            ? "border-rose-400/28 bg-[#12101A]"
            : "border-amber-400/24 bg-[#12131B]",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="br-mono rounded-md border border-white/[0.12] bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-semibold text-[#E2E8F0]">
              Q{index + 1}
            </span>
            <Badge tone={isBlocker ? "missing" : "unclear"}>
              {isBlocker ? <ShieldAlert aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
              <span>{isBlocker ? "Critical Blocker" : "Scope Clarification"}</span>
            </Badge>
          </div>
          <span className="text-[11px] font-medium text-[#A8B3C5]">
            Illustrative Options — Not Yet Agreed
          </span>
        </div>

        <h3 className="text-sm font-semibold leading-snug text-[#F5F7FA]">
          {q.question}
        </h3>

        {q.options.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label={q.question}>
            {q.options.map((opt, j) => {
              const isOther = /^other\b/i.test(opt);
              const letter = isOther ? "Other" : String.fromCharCode(65 + j);
              const label = isOther ? "Other / Specify Exact Requirement" : opt;
              const active = chosen === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedOptions((prev) => ({ ...prev, [q.findingId]: opt }))}
                  className={cn(
                    "br-focus flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.99]",
                    active
                      ? "border-blue-400/55 bg-blue-500/18 text-white"
                      : "border-white/[0.08] bg-black/25 text-[#CBD5E1] hover:border-white/[0.18] hover:bg-white/[0.04]",
                  )}
                >
                  <span
                    className={cn(
                      "br-mono mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                      active
                        ? "bg-blue-500 text-white"
                        : "bg-white/[0.08] text-[#A8B3C5]",
                    )}
                  >
                    {letter}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-white/[0.08] bg-black/25 px-3 py-2 text-xs text-[#A8B3C5]">
            Open-ended specification required — enter the client&apos;s written confirmation directly.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
          <span className="text-[11px] text-[#748096]">
            {chosen
              ? `Preview selection: ${chosen} (not saved until recorded)`
              : "Record confirmed client response to update the brief."}
          </span>
          <Button variant="sapphire" size="xs" onClick={() => onOpenEditor(q.findingId)}>
            <span>Record Client Answer</span>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </article>
    );
  }

  return (
    <div className="flex flex-col gap-5" data-slot="clarifications-view">
      {/* Top command banner */}
      <Card surface="indigo" className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="unclear">Human Review Required Prior to Dispatch</Badge>
              {result.remainingQuestions.length > 0 && (
                <Badge tone="neutral">
                  +{result.remainingQuestions.length} queued
                </Badge>
              )}
            </div>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-white">
              Prioritized Client Inquiry Queue
            </h2>
            <p className="text-xs leading-relaxed text-[#CBD5E1]">
              All option choices are strictly illustrative placeholders and are explicitly marked “not agreed yet” in exported messages.
            </p>
          </div>
          <Reply review={result} onApply={onApplyReply} />
        </div>
      </Card>

      {!result.questions.length ? (
        <Card surface="confirmed" className="p-6">
          <div className="flex items-center gap-3 text-sky-100">
            <CircleCheck className="size-5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">No Outstanding Client Inquiries</h3>
              <p className="text-xs text-[#CBD5E1]">
                All required clarification prompts have been resolved or marked not applicable.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Question Deck */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {blockers.length > 0 && (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#FDA4AF]">
                    Critical Blockers ({blockers.length})
                  </h3>
                  <span className="text-[11px] text-[#A8B3C5]">
                    Must resolve prior to quotation
                  </span>
                </div>
                {blockers.map((q) => renderQuestionCard(q, result.questions.indexOf(q)))}
              </section>
            )}

            {scopeItems.length > 0 && (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#FCD34D]">
                    Scope Clarifications ({scopeItems.length})
                  </h3>
                  <span className="text-[11px] text-[#A8B3C5]">
                    Reduces ambiguity &amp; change risk
                  </span>
                </div>
                {scopeItems.map((q) => renderQuestionCard(q, result.questions.indexOf(q)))}
              </section>
            )}
          </div>

          {/* Right: Segmented Format Switcher + Copy Preview */}
          <div className="lg:col-span-5">
            <Card surface="obsidian" className="lg:sticky lg:top-24">
              <CardHeader className="gap-3 border-b border-white/[0.08] pb-4">
                <div className="flex flex-col gap-1">
                  <CardTitle>Outgoing Message Composer</CardTitle>
                  <CardDescription>
                    Toggle between chat threads (WhatsApp / Slack) and formal email formatting.
                  </CardDescription>
                </div>
                <SegmentedControl
                  id="question-channel"
                  ariaLabel="Question message channel"
                  size="sm"
                  fullWidth
                  value={channel}
                  onChange={onChannelChange}
                  options={[
                    { value: "whatsapp", label: "WhatsApp", icon: MessageSquare },
                    { value: "slack", label: "Slack", icon: MessagesSquare },
                    { value: "email", label: "Email", icon: Mail },
                    { value: "plain", label: "Plain" },
                  ]}
                />
              </CardHeader>
              <CardContent className="flex flex-col gap-4 pt-4">
                <pre className="br-mono max-h-[420px] overflow-auto rounded-xl border border-white/[0.08] bg-[#07090F] p-4 text-[11px] leading-relaxed whitespace-pre-wrap text-[#E2E8F0]">
                  {formatted}
                </pre>
                <div className="flex flex-col gap-2">
                  <CopyButton
                    text={formatted}
                    label={copyLabel}
                    copiedLabel="Copied to Clipboard"
                    className="w-full"
                  />
                  <p className="text-center text-[11px] text-[#748096]">
                    Manual dispatch only — verify recipient and terms before sending.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
