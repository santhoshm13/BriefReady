"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  LockKeyhole,
  MinusCircle,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
import { cn } from "@/lib/ui/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const BEATS = [
  {
    num: "01",
    title: "Pre-Check & Line Index",
    subtitle: "Lexical inspection before any model call.",
    summary:
      "Every submitted line receives a permanent index (S1, S2, …). Ambiguous modifiers, negations, dates, and quantities are surfaced locally at zero API cost.",
    lines: [
      { id: 1, text: "Build a modern website for my bakery with standard online ordering quickly." },
      { id: 2, text: "We do NOT need online payments yet." },
    ],
    badge: "S1–S2 indexed locally",
  },
  {
    num: "02",
    title: "Quote-First Extraction",
    subtitle: "Schema-constrained candidate claims.",
    summary:
      "Structured extraction attaches a verbatim source quotation and line reference to every candidate claim. Uncited assumptions never enter the brief.",
    items: [
      { lineId: 1, status: "confirmed" as const, claim: "Bakery website", quote: "website for my bakery" },
      { lineId: 1, status: "unclear" as const, claim: "Fulfilment method", quote: "standard online ordering" },
      { lineId: 2, status: "excluded" as const, claim: "Online payments", quote: "We do NOT need online payments yet" },
    ],
  },
  {
    num: "03",
    title: "Deterministic Guardrails",
    subtitle: "Plain code verifies every claim.",
    summary:
      "Exact substring offsets, numeric checks, negation boundaries, and deadline-vs-scope clashes are checked deterministically. Anything unsupported is downgraded to Blocked for Review.",
    checks: [
      { label: "Exact offset match", result: "Passed (3/3 quotes located)" },
      { label: "Negation boundary on S2", result: "Moved out of Confirmed Scope" },
      { label: "Unsupported page count", result: "Blocked before checklist" },
    ],
  },
  {
    num: "04",
    title: "Human Review & Manual Copy",
    subtitle: "Nothing is sent without approval.",
    summary:
      "Review open questions with illustrative options clearly labeled “not agreed yet”, edit the “To be confirmed” brief, and copy manually into WhatsApp, Slack, or Email.",
    outputs: [
      "Editable brief & confirmed checklist",
      "Prioritized A / B / C inquiry queue",
      "Manual copy or PDF export — no auto-send",
    ],
  },
] as const;

export function LandingPage({
  onContinueGuest,
  onSignIn,
  cloudAvailable,
}: {
  onContinueGuest: () => void;
  onSignIn: () => void;
  cloudAvailable: boolean;
}) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [beat, setBeat] = React.useState(0);
  const [previewMode, setPreviewMode] = React.useState<"verified" | "raw">("verified");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        if (!trackRef.current) return;
        // Restrained hero entrance
        gsap.from(".br-hero-item", {
          y: 14,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });

        // One pinned scrollytelling showcase driven strictly by scroll progress
        ScrollTrigger.create({
          trigger: trackRef.current,
          start: "top 80px",
          end: "+=720",
          pin: true,
          scrub: 0.35,
          anticipatePin: 1,
          onUpdate: (self) => {
            const idx = Math.min(BEATS.length - 1, Math.floor(self.progress * BEATS.length));
            setBeat(idx);
          },
        });
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  function jumpToBeat(index: number) {
    setBeat(index);
  }

  const activeBeat = BEATS[beat];

  return (
    <div ref={rootRef} className="min-h-dvh bg-[#F5EBE0] text-[#2C221B]">
      {/* Translucent frosted Apple-style sticky navbar */}
      <header className="br-nav-glass sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-8 shrink-0" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#2C221B]" translate="no">
              BriefReady
            </span>
          </div>

          <nav aria-label="Landing sections" className="hidden items-center gap-7 text-sm font-medium text-[#56483E] md:flex">
            <a href="#how-it-works" className="br-focus rounded-md transition-colors hover:text-[#7F5539]">
              How It Works
            </a>
            <a href="#guardrails" className="br-focus rounded-md transition-colors hover:text-[#7F5539]">
              Guardrails
            </a>
            <a href="#compare-modes" className="br-focus rounded-md transition-colors hover:text-[#7F5539]">
              Compare Modes
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onContinueGuest}>
              Continue as Guest
            </Button>
            <Button variant="primary" size="sm" onClick={onSignIn}>
              Sign In
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-12 lg:pt-20 lg:pb-24">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <h1 className="br-hero-item text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-[#2C221B] sm:text-5xl">
              Turn messy client messages into quote-ready scope briefs.
            </h1>
            <p className="br-hero-item max-w-[56ch] text-base leading-relaxed text-[#56483E]">
              Every claim is pinned to an indexed source line, screened by deterministic negation and conflict checks, and held for human review before anything leaves your desk.
            </p>

            {/* Two side-by-side entry CTAs with capability notes */}
            <div className="br-hero-item grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-2xl border border-[#D6CCC2] bg-[#FAF5EF] p-4 shadow-[0_6px_20px_rgba(127,85,57,0.07)]">
                <Button variant="secondary" size="lg" className="w-full" onClick={onContinueGuest}>
                  <span>Continue as Guest</span>
                  <ArrowRight aria-hidden="true" />
                </Button>
                <p className="text-xs leading-relaxed text-[#56483E]">
                  Instant single-message analysis, evidence verification, editable brief, and client questions — no account required.
                </p>
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-[#B08968]/50 bg-[#EDE0D4] p-4 shadow-[0_6px_20px_rgba(127,85,57,0.08)]">
                <Button variant="primary" size="lg" className="w-full" onClick={onSignIn}>
                  <span>Sign In</span>
                  <ArrowRight aria-hidden="true" />
                </Button>
                <p className="text-xs leading-relaxed text-[#56483E]">
                  Access the full workspace dashboard with project creation, saved version history, and structured version comparison.
                </p>
              </div>
            </div>
          </div>

          {/* Live interactive mini preview card */}
          <div className="br-hero-item lg:col-span-6">
            <div className="br-paper overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2] bg-[#EDE0D4] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="br-mono text-[11px] font-semibold text-[#56483E]">
                    Illustrative Client Snippet
                  </span>
                </div>
                <div className="inline-flex rounded-full border border-[#D6CCC2] bg-[#F5EBE0] p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    aria-pressed={previewMode === "raw"}
                    onClick={() => setPreviewMode("raw")}
                    className={cn(
                      "br-focus rounded-full px-2.5 py-1 transition-colors",
                      previewMode === "raw"
                        ? "bg-[#7F5539] text-[#F5EBE0]"
                        : "text-[#56483E] hover:text-[#2C221B]",
                    )}
                  >
                    Raw Message
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewMode === "verified"}
                    onClick={() => setPreviewMode("verified")}
                    className={cn(
                      "br-focus rounded-full px-2.5 py-1 transition-colors",
                      previewMode === "verified"
                        ? "bg-[#7F5539] text-[#F5EBE0]"
                        : "text-[#56483E] hover:text-[#2C221B]",
                    )}
                  >
                    Verified Evidence
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-col gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3.5 text-sm leading-relaxed text-[#2C221B]">
                  <p className="flex items-start gap-2.5">
                    <LineBadge lineId={1} className="mt-1" />
                    <span>
                      Build a <span className={previewMode === "verified" ? "br-sig-vague" : ""}>modern</span> website for my bakery with{" "}
                      <span className={previewMode === "verified" ? "br-sig-vague" : ""}>standard online ordering</span> quickly.
                    </span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <LineBadge lineId={2} className="mt-1" />
                    <span>
                      <span className={previewMode === "verified" ? "br-sig-neg" : ""}>We do NOT need online payments yet.</span>
                    </span>
                  </p>
                </div>

                {previewMode === "verified" ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#7F5539] bg-[#EDE0D4] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <StatusBadge status="confirmed" />
                        <span className="font-semibold text-[#2C221B]">Bakery website</span>
                      </div>
                      <LineBadge lineId={1} />
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <StatusBadge status="unclear" />
                        <span className="font-semibold text-[#2C221B]">Order fulfilment method</span>
                      </div>
                      <LineBadge lineId={1} />
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#B08968] bg-[#D5BDAF] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <StatusBadge status="excluded" />
                        <span className="font-semibold text-[#2C221B]">Online payments (held out)</span>
                      </div>
                      <LineBadge lineId={2} />
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#B08968] bg-[#EDEDE9] px-4 py-3 text-xs leading-relaxed text-[#56483E]">
                    Raw correspondence arrives with vague modifiers, hidden exclusions, and unstated dependencies. Select Verified Evidence to inspect how BriefReady separates confirmed work from open decisions.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Compact Sticky Scrollytelling Walkthrough (One Section Only) */}
        <section id="how-it-works" className="border-y border-[#D6CCC2] bg-[#EDEDE9]">
          <div ref={trackRef} className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:py-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#2C221B] sm:text-3xl">
                  Four stages from unstructured message to defensible brief.
                </h2>
                <p className="mt-2 max-w-[62ch] text-sm text-[#56483E]">
                  Scroll through each verification gate or select a step below.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={onContinueGuest}>
                <span>Skip to Guest Mode</span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Step selector dots */}
              <div className="flex flex-col gap-2.5 lg:col-span-5">
                {BEATS.map((item, idx) => {
                  const active = idx === beat;
                  return (
                    <button
                      key={item.num}
                      type="button"
                      onClick={() => jumpToBeat(idx)}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "br-focus flex items-start gap-3 rounded-2xl border p-4 text-left transition-[background-color,border-color,transform] duration-150",
                        active
                          ? "border-[#7F5539] bg-[#EDE0D4] shadow-[0_6px_18px_rgba(127,85,57,0.09)]"
                          : "border-[#D6CCC2] bg-[#FAF5EF] hover:border-[#B08968]",
                      )}
                    >
                      <span
                        className={cn(
                          "br-mono mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                          active ? "bg-[#7F5539] text-[#F5EBE0]" : "bg-[#E3D5CA] text-[#56483E]",
                        )}
                      >
                        {item.num}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#2C221B]">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[#56483E]">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active beat showcase canvas */}
              <div className="br-paper flex flex-col justify-between gap-5 rounded-2xl p-6 lg:col-span-7">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Pill tone="chestnut">
                      <span className="br-mono">Stage {activeBeat.num}</span>
                    </Pill>
                    <span className="text-xs font-medium text-[#6E6158]">{activeBeat.subtitle}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-[#2C221B]">{activeBeat.title}</h3>
                  <p className="max-w-[60ch] text-sm leading-relaxed text-[#56483E]">
                    {activeBeat.summary}
                  </p>
                </div>

                {beat === 0 && (
                  <div className="flex flex-col gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4 text-sm">
                    {BEATS[0].lines.map((l) => (
                      <p key={l.id} className="flex items-start gap-2.5 text-[#2C221B]">
                        <LineBadge lineId={l.id} className="mt-0.5" />
                        <span>{l.text}</span>
                      </p>
                    ))}
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#7F5539]">
                      <FileSearch className="size-3.5" aria-hidden="true" />
                      {BEATS[0].badge}
                    </p>
                  </div>
                )}

                {beat === 1 && (
                  <div className="flex flex-col gap-2">
                    {BEATS[1].items.map((it) => (
                      <div
                        key={it.claim}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <StatusBadge status={it.status} />
                          <span className="font-semibold text-[#2C221B]">{it.claim}</span>
                        </div>
                        <span className="flex items-center gap-1.5 text-[#56483E]">
                          <LineBadge lineId={it.lineId} />
                          <span>“{it.quote}”</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {beat === 2 && (
                  <div className="flex flex-col gap-2">
                    {BEATS[2].checks.map((c) => (
                      <div
                        key={c.label}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#9C6644]/50 border-l-2 bg-[#E3D5CA] px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-[#2C221B]">{c.label}</span>
                        <span className="br-mono text-[#7F5539]">{c.result}</span>
                      </div>
                    ))}
                  </div>
                )}

                {beat === 3 && (
                  <div className="flex flex-col gap-2">
                    {BEATS[3].outputs.map((line) => (
                      <div
                        key={line}
                        className="flex items-center gap-2.5 rounded-xl border border-[#7F5539] bg-[#EDE0D4] px-3.5 py-2.5 text-xs font-medium text-[#2C221B]"
                      >
                        <UserCheck className="size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
                        <span>{line}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Typical AI vs BriefReady Negation Showcase */}
        <section id="guardrails" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#2C221B]">
              Negation Guardrail: Typical AI Summary vs. BriefReady
            </h2>
            <p className="mt-1.5 text-sm text-[#56483E]">
              Client line <LineBadge lineId={2} />: “We do NOT need online payments yet.”
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <article className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#B08968] bg-[#EDEDE9] p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6158]">
                <AlertTriangle className="size-4 text-[#9C6644]" aria-hidden="true" />
                <span>Typical Unchecked Summary</span>
              </div>
              <p className="text-sm font-semibold text-[#2C221B]">
                “Build bakery ordering website with online payments.”
              </p>
              <p className="text-xs leading-relaxed text-[#56483E]">
                A generic summary reads the keyword “online payments”, drops the negation marker “NOT … yet”, and quietly adds checkout integration into the project estimate.
              </p>
            </article>
            <article className="flex flex-col gap-3 rounded-2xl border border-[#7F5539] bg-[#EDE0D4] p-6 shadow-[0_6px_20px_rgba(127,85,57,0.08)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7F5539]">
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>BriefReady Deterministic Verification</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status="excluded" />
                <span className="text-sm font-semibold text-[#2C221B]">
                  Online payments — excluded from confirmed deliverables
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#56483E]">
                The negation check identifies “NOT … yet” adjacent to the quoted phrase on S2, records the exclusion for boundary protection, and omits it from the actionable checklist.
              </p>
            </article>
          </div>
        </section>

        {/* Guest vs Signed-In Mode Strip */}
        <section id="compare-modes" className="border-t border-[#D6CCC2] bg-[#EDEDE9]">
          <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#2C221B]">
              Choose your working mode
            </h2>
            <p className="mt-1.5 max-w-[60ch] text-sm text-[#56483E]">
              Capabilities match the actual persistence layer in this repository — local browser storage for Guests, Supabase account storage when signed in.
            </p>
            <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="br-paper flex flex-col justify-between gap-6 rounded-2xl p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#2C221B]">Guest Session</h3>
                    <Pill tone="neutral">Saved in this browser</Pill>
                  </div>
                  <p className="text-xs leading-relaxed text-[#56483E]">
                    Zero-friction single-message tool stored exclusively in local browser storage.
                  </p>
                  <ul className="flex flex-col gap-2 text-sm text-[#2C221B]">
                    {[
                      "Smart Message Intake Desk with live signal preview",
                      "Indexed source markup (S1, S2, …) & bidirectional highlights",
                      "Scope Instruments, guardrail intercepts & Readiness Gate",
                      "Editable brief, checklist, PDF export & client inquiry copy",
                    ].map((row) => (
                      <li key={row} className="flex items-start gap-2">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
                        <span>{row}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2 text-[#6E6158]">
                      <MinusCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>Excludes projects, version history, comparison &amp; share links</span>
                    </li>
                  </ul>
                </div>
                <Button variant="secondary" size="lg" onClick={onContinueGuest}>
                  <span>Continue as Guest</span>
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>

              <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#7F5539] bg-[#EDE0D4] p-6 shadow-[0_6px_20px_rgba(127,85,57,0.08)]">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#2C221B]">Signed-In Workspace</h3>
                    <Pill tone="chestnut">
                      {cloudAvailable ? "Saved to your account" : "Requires Supabase config"}
                    </Pill>
                  </div>
                  <p className="text-xs leading-relaxed text-[#56483E]">
                    Full multi-project workspace backed by Supabase version records and single-use review links.
                  </p>
                  <ul className="flex flex-col gap-2 text-sm text-[#2C221B]">
                    {[
                      "Everything included in Guest Session",
                      "Create projects and save new revisions to your account",
                      "Vertical Revision Timeline for inspecting prior versions",
                      "3-Tab Version Comparison Studio & single-use client review links",
                    ].map((row) => (
                      <li key={row} className="flex items-start gap-2">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
                        <span>{row}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button variant="primary" size="lg" onClick={onSignIn}>
                  <span>Sign In</span>
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Formal Footer */}
      <footer className="border-t border-[#D6CCC2] bg-[#F5EBE0]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <BrandMark className="size-6" />
              <span className="text-sm font-semibold text-[#2C221B]" translate="no">
                BriefReady
              </span>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#56483E]">
              Human review is required before sending any brief or quotation. No message is ever transmitted to a client automatically.
            </p>
          </div>
          <div className="flex max-w-lg items-start gap-2.5 rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] px-4 py-3 text-xs leading-relaxed text-[#56483E]">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
            <p>
              Submitted messages are sent to the Gemini API for analysis. Remove passwords, NDAs, and sensitive personal details prior to submission. Guest drafts persist solely in this browser; signed-in versions persist in Supabase.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
