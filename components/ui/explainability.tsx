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
        "flex items-start gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.09] px-3.5 py-3 text-xs leading-relaxed text-[#CBD5E1]",
        className,
      )}
    >
      <LockKeyhole className="mt-0.5 size-4 shrink-0 text-indigo-300" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-indigo-200">Confidentiality Advisory</span>
        <span>
          {mode === "local"
            ? "Local matching executes within this browser session. Reply reconciliation and PDF/image/audio transcription transmit selected content to the Gemini API. Exclude credentials, NDAs, and sensitive personal identifiers. Drafts persist solely in local browser storage with no automated dispatch."
            : mode === "deep"
              ? "Two structured Gemini API calls inspect claims, omissions, and translations. Exclude credentials, NDAs, and sensitive personal identifiers prior to submission. Drafts persist solely in local browser storage with no automated dispatch."
              : "Submitted correspondence is transmitted to the Gemini API for structured extraction. Exclude credentials, NDAs, and sensitive personal identifiers prior to submission. Drafts persist solely in local browser storage with no automated dispatch."}
        </span>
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
          ? "border-rose-400/30 bg-rose-500/[0.08]"
          : status === "unclear"
            ? "border-amber-400/25 bg-amber-500/[0.07]"
            : "border-blue-400/25 bg-blue-500/[0.08]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#F5F7FA]">Verification Provenance</span>
        <span className="br-mono rounded-md border border-white/[0.12] bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#CBD5E1]">
          {code}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-[11px] text-[#8E9BB0]">Source Line Reference</dt>
          <dd className="flex items-center gap-1.5 text-[#E2E8F0]">
            {lineId ? <LineBadge lineId={lineId} tone={blockedReason ? "blocked" : status} /> : "Not cited"}
            {support && <span className="text-[11px] text-[#A8B3C5]">{support}</span>}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-[11px] text-[#8E9BB0]">Lexical Pre-Scan Signal</dt>
          <dd className="text-[#E2E8F0]">{preScanSignal(quote)}</dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <dt className="text-[11px] text-[#8E9BB0]">Verbatim Quoted Passage</dt>
          <dd className="rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-1.5 font-normal leading-relaxed text-[#E2E8F0]">
            {quote ? `“${quote}”` : "No verbatim passage available for this entry."}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <dt className="text-[11px] text-[#8E9BB0]">Deterministic Disposition</dt>
          <dd className="leading-relaxed text-[#E2E8F0]">{disposition}</dd>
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
        "rounded-2xl border border-indigo-400/25 bg-[#0D1220] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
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
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/18 text-indigo-200">
            <Workflow className="size-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[#F5F7FA]">
              Four-Stage Verification Methodology
            </span>
            <span className="text-xs text-[#A8B3C5]">
              Deterministic safeguards governing extraction, citation matching, and human approval.
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[#A8B3C5] transition-transform duration-200 ease-out",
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
              className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#111726]/90 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="br-mono text-[10px] font-semibold tracking-wider text-sky-300">
                  {code}
                </span>
                <Icon className="size-4 text-indigo-300" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-semibold text-[#F5F7FA]">{title}</h4>
              <p className="text-xs leading-relaxed text-[#A8B3C5]">{body}</p>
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
        "rounded-2xl border p-4",
        partial
          ? "border-amber-400/35 bg-amber-500/[0.11]"
          : readyToQuote
            ? "border-sky-400/35 bg-sky-500/[0.11]"
            : "border-rose-400/35 bg-rose-500/[0.11]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl border",
            partial
              ? "border-amber-400/35 bg-amber-500/20 text-[#FCD34D]"
              : readyToQuote
                ? "border-sky-400/35 bg-sky-500/20 text-[#7DD3FC]"
                : "border-rose-400/35 bg-rose-500/20 text-[#FDA4AF]",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#F5F7FA]">
              Readiness Assessment
            </span>
            <span className="br-mono text-[11px] font-medium text-[#E2E8F0]">
              {referencedTopics} / 7 dimensions referenced
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#E2E8F0]">{summary}</p>
          <div className="mt-1 grid grid-cols-1 gap-2 border-t border-white/[0.10] pt-2.5 text-xs sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-[#A8B3C5]">Part 1 · Dimension Coverage</span>
              <span className="font-medium text-[#F5F7FA]">
                {referencedTopics} of 7 core dimensions cited in source text
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-[#A8B3C5]">Part 2 · Critical Unresolved Dependencies</span>
              <span className="font-medium text-[#F5F7FA]">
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
