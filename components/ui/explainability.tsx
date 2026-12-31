"use client";

import * as React from "react";
import {
  ChevronDown,
  FileSearch,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/ui/cn";
import { LineBadge } from "./badge";
import { formatLineId, getDeterministicCode, preScanSignal } from "@/lib/ui/present";
import type { Status } from "@/lib/contracts";

export function ConfidentialityAdvisory({
  mode,
  className,
}: {
  mode: "ai" | "deep" | "local";
  className?: string;
}) {
  return (
    <div
      data-slot="confidentiality-advisory"
      className={cn(
        "flex items-start gap-2 text-xs leading-relaxed text-[#bbb9b1]",
        className,
      )}
    >
      <LockKeyhole className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        {mode === "local"
          ? "Text stays on this device during analysis. Processing replies, PDFs, images and audio uses Gemini."
          : "Gemini will process this request. Remove passwords and sensitive details first."}
      </div>
    </div>
  );
}

export function ProvenancePanel({
  lineId,
  quote,
  blockedReason,
  status,
  reason,
  isManual,
  support,
  className,
}: {
  lineId: number | null;
  quote: string | null;
  blockedReason?: string | null;
  status: Status;
  reason: string;
  isManual?: boolean;
  support?: string;
  className?: string;
}) {
  const code = getDeterministicCode(blockedReason ?? null, status, !!isManual);
  const formattedBlockReason = blockedReason
    ? /[.!?]$/.test(blockedReason.trim())
      ? blockedReason.trim()
      : `${blockedReason.trim()}.`
    : "";
  const disposition = blockedReason
    ? `Downgraded for Review — ${formattedBlockReason} Excluded from confirmed scope pending human confirmation.`
    : isManual
      ? "Confirmed via Human Override — Recorded as user-supplied requirement."
      : status === "excluded"
        ? "Excluded / Deferred — Retained for audit traceability and omitted from active deliverables."
        : status === "unclear"
          ? "Held for Clarification — Requires concrete specification prior to quotation."
          : status === "missing"
            ? "Missing Core Dimension — No verbatim citation present in client submission."
            : lineId
              ? `Verified — Exact quote located on line ${formatLineId(lineId)}. ${reason}`
              : reason;

  return (
    <div
      data-slot="provenance-panel"
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border p-3.5 text-xs",
        blockedReason
          ? "border-accent/30 bg-accent/[0.08]"
          : status === "unclear"
            ? "border-accent/25 bg-accent/[0.07]"
            : "border-accent/25 bg-accent/[0.08]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#faf9f5]">Verification Provenance</span>
        <span className="br-mono rounded-md border border-white/[0.12] bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9d7cf]">
          {code}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-[11px] text-[#b4b1a8]">Source Line Reference</dt>
          <dd className="flex items-center gap-1.5 text-[#eae7e0]">
            {lineId ? <LineBadge lineId={lineId} tone={blockedReason ? "blocked" : status} /> : "Not cited"}
            {support && <span className="text-[11px] text-[#bbb9b1]">{support}</span>}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-[11px] text-[#b4b1a8]">Lexical Pre-Scan Signal</dt>
          <dd className="text-[#eae7e0]">{preScanSignal(quote)}</dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <dt className="text-[11px] text-[#b4b1a8]">Verbatim Quoted Passage</dt>
          <dd className="rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5 font-normal leading-relaxed text-[#eae7e0]">
            {quote ? `“${quote}”` : "No verbatim passage available for this entry."}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <dt className="text-[11px] text-[#b4b1a8]">Deterministic Disposition</dt>
          <dd className="leading-relaxed text-[#eae7e0]">{disposition}</dd>
        </div>
      </dl>
    </div>
  );
}

const pipelineStages = [
  {
    code: "STAGE 01",
    title: "Input Validation & Lexical Pre-Scan",
    icon: FileSearch,
    body: "Enforces character limits (8–5,000), normalizes line boundaries (S1, S2, …), detects non-project submissions, and flags ambiguous modifiers prior to extraction.",
  },
  {
    code: "STAGE 02",
    title: "Schema-Constrained Extraction",
    icon: Sparkles,
    body: "Extracts structured candidate claims, statuses, topics, and verbatim citations through the Gemini API using strict Zod validation. Optional second-pass review highlights possible omissions.",
  },
  {
    code: "STAGE 03",
    title: "Deterministic Quote, Negation & Conflict Verification",
    icon: ShieldCheck,
    body: "Verifies exact character offsets against the source line, checks numeric consistency, isolates negations and deferrals, detects deadline-vs-scope clashes, and withholds unsupported claims for review.",
  },
  {
    code: "STAGE 04",
    title: "Human-in-the-Loop Review & Local Persistence",
    icon: UserCheck,
    body: "All edits, dismissals, and reply approvals replay deterministically against immutable verified source findings. Working drafts persist locally in this browser with optional versioned cloud save.",
  },
] as const;

export function PipelineMethodology({
  defaultOpen = false,
  className,
}: {
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <section
      data-slot="pipeline-methodology"
      className={cn(
        "rounded-2xl border border-accent/25 bg-[#0e0e0e] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="br-focus flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left transition-colors hover:bg-white/[0.03]"
      >
        <span className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/18 text-accent">
            <Workflow className="size-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[#faf9f5]">
              Four-Stage Verification Methodology
            </span>
            <span className="text-xs text-[#bbb9b1]">
              Deterministic safeguards governing extraction, citation matching, and human approval.
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[#bbb9b1] transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="grid grid-cols-1 gap-3 border-t border-white/[0.08] p-5 md:grid-cols-2">
          {pipelineStages.map(({ code, title, icon: Icon, body }) => (
            <article
              key={code}
              className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#121212]/90 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="br-mono text-[10px] font-semibold tracking-wider text-accent">
                  {code}
                </span>
                <Icon className="size-4 text-accent" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-semibold text-[#faf9f5]">{title}</h4>
              <p className="text-xs leading-relaxed text-[#bbb9b1]">{body}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ReadinessCallout({
  referencedTopics,
  blockerTopics,
  readyToQuote,
  partial,
  summary,
  className,
}: {
  referencedTopics: number;
  blockerTopics: string[];
  readyToQuote: boolean;
  partial?: boolean;
  summary: string;
  className?: string;
}) {
  const Icon = partial ? ShieldAlert : readyToQuote ? ShieldCheck : ShieldAlert;
  return (
    <div
      data-slot="readiness-callout"
      className={cn(
        "rounded-2xl border border-white/15 bg-[#121212] p-4",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl border",
            readyToQuote && !partial
              ? "border-white/20 bg-white/5 text-white"
              : "border-accent/30 bg-accent/10 text-accent",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#faf9f5]">
              Readiness Assessment
            </span>
            <span className="br-mono text-[11px] font-medium text-[#eae7e0]">
              {referencedTopics} / 7 dimensions referenced
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#eae7e0]">{summary}</p>
          <div className="mt-1 grid grid-cols-1 gap-2 border-t border-white/[0.10] pt-2.5 text-xs sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-[#bbb9b1]">Part 1 · Dimension Coverage</span>
              <span className="font-medium text-[#faf9f5]">
                {referencedTopics} of 7 core dimensions cited in source text
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-[#bbb9b1]">Part 2 · Critical Unresolved Dependencies</span>
              <span className="font-medium text-[#faf9f5]">
                {blockerTopics.length > 0
                  ? blockerTopics.join(", ")
                  : "None — ready for quotation subject to human review"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
