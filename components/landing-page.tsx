"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, LockKeyhole } from "lucide-react";
import { BrandMark } from "./ui/brand-mark";
import { LandingHowItWorks } from "./landing-how-it-works";

const GUEST_POINTS = [
  "Paste a single message and inspect indexed source lines (S1, S2…)",
  "Quote-backed findings, Blocked for Review flags, and conflict checks",
  "Editable “To be confirmed” brief, checklist, and client questions",
  "Draft stored solely in this browser — no account required",
] as const;

const ACCOUNT_POINTS = [
  "Everything in Guest Mode plus a structured multi-project dashboard",
  "Save named project revisions and browse version history",
  "Compare two versions across summary, project areas, and message diff",
  "Share read-only briefs for review when Supabase is configured",
] as const;

export function LandingPage({
  onContinueGuest,
  onSignIn,
  signedIn,
  onSignUp,
}: {
  onContinueGuest: () => void;
  onSignIn: () => void;
  signedIn: boolean;
  onSignUp: () => void;
}) {
  const reduced = useReducedMotion();

  const enterProps = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div className="br-lp-root min-h-dvh bg-[#F5EBE0] text-[#2C221B]">
      {/* 1. Compact Sticky Frosted Header */}
      <header className="br-lp-nav sticky top-0 z-40 border-b border-[#D6CCC2]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <a
            href="#main-content"
            className="br-focus inline-flex shrink-0 items-center gap-2.5 rounded-lg text-[15px] font-semibold tracking-[-0.02em] text-[#2C221B]"
          >
            <BrandMark className="size-8" />
            <span>BriefReady</span>
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-2.5 text-xs font-medium text-[#56483E] md:flex"
          >
            <a
              href="#how-it-works"
              className="br-focus inline-flex min-h-9 items-center rounded-xl border border-[#D6CCC2] bg-[#EDE0D4]/65 px-3.5 text-xs font-medium text-[#56483E] transition-[background-color,border-color,color,transform] duration-150 ease-out hover:border-[#B08968] hover:bg-[#EDE0D4] hover:text-[#2C221B] active:scale-[0.98]"
            >
              How It Works
            </a>
            <a
              href="#modes"
              className="br-focus inline-flex min-h-9 items-center rounded-xl border border-[#D6CCC2] bg-[#EDE0D4]/65 px-3.5 text-xs font-medium text-[#56483E] transition-[background-color,border-color,color,transform] duration-150 ease-out hover:border-[#B08968] hover:bg-[#EDE0D4] hover:text-[#2C221B] active:scale-[0.98]"
            >
              Modes
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onContinueGuest}
              className="br-focus inline-flex min-h-9 items-center justify-center rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3 text-xs font-semibold text-[#2C221B] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#B08968] hover:bg-[#EDE0D4] active:scale-[0.98] sm:px-3.5"
            >
              <span className="hidden sm:inline">Continue as Guest</span>
              <span className="sm:hidden">Guest</span>
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="br-focus inline-flex min-h-9 items-center justify-center rounded-xl border border-[#7F5539] bg-[#7F5539] px-3.5 text-xs font-semibold text-[#F5EBE0] shadow-[0_2px_10px_rgba(127,85,57,0.18)] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#9C6644] hover:bg-[#9C6644] active:scale-[0.98]"
            >
              {signedIn ? "Open Workspace" : "Sign In"}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* 2. Clean Editorial Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:flex lg:min-h-[calc(100dvh-4.25rem)] lg:flex-col lg:justify-center lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div className="max-w-3xl lg:col-span-7" {...enterProps}>
              <p className="br-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6E6158]">
                Evidence-First Scoping · Pre-Quote Verification
              </p>
              <h1 className="mt-4 text-[clamp(2.35rem,5vw,4.05rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-[#2C221B]">
                Turn vague client messages into{" "}
                <span className="text-[#7F5539]">verified project briefs.</span>
              </h1>
              <p className="mt-5 max-w-[58ch] text-base leading-relaxed text-[#56483E] sm:text-lg">
                Every confirmed requirement is anchored to an exact client quote.
                Unresolved details, negations, and contradictions stay marked{" "}
                <span className="font-medium text-[#2C221B]">
                  To be confirmed
                </span>{" "}
                before you quote.
              </p>

              {/* Side-by-side entry CTAs with accurate capability captions */}
              <div className="mt-9 grid max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onContinueGuest}
                    className="br-focus inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#B08968] bg-[#EDE0D4] px-5 text-sm font-semibold text-[#2C221B] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#7F5539] hover:bg-[#E6CCB2] active:scale-[0.98]"
                  >
                    Continue as Guest
                    <ArrowRight className="size-4 text-[#7F5539]" aria-hidden="true" />
                  </button>
                  <p className="text-xs leading-relaxed text-[#6E6158]">
                    Instant single-message scoping. No signup required; draft
                    stays in this browser.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="br-focus inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#7F5539] bg-[#7F5539] px-5 text-sm font-semibold text-[#F5EBE0] shadow-[0_6px_18px_rgba(127,85,57,0.18)] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#9C6644] hover:bg-[#9C6644] active:scale-[0.98]"
                  >
                    {signedIn ? "Open Workspace" : "Sign In"}
                  </button>
                  <p className="text-xs leading-relaxed text-[#6E6158]">
                    Full dashboard with saved projects, version history, and
                    structured comparison.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Right-column Clarifying Lens logo showcase */}
            <motion.div
              className="flex justify-center lg:col-span-5 lg:justify-end"
              {...(reduced
                ? {}
                : {
                    initial: { opacity: 0, y: 12 },
                    animate: { opacity: 1, y: 0 },
                    transition: {
                      duration: 0.48,
                      delay: 0.08,
                      ease: [0.22, 1, 0.36, 1] as const,
                    },
                  })}
            >
              <div className="flex w-full max-w-[340px] flex-col items-center justify-center gap-5 rounded-3xl border border-[#D6CCC2] bg-[#EDE0D4] p-8 shadow-[0_14px_34px_rgba(127,85,57,0.08)] sm:p-10">
                <div className="flex size-44 items-center justify-center rounded-2xl border border-[#D6CCC2] bg-[#F5EBE0] p-6 sm:size-48">
                  <BrandMark className="size-full" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold tracking-[-0.02em] text-[#2C221B]">
                    BriefReady
                  </p>
                  <p className="br-mono mt-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6E6158]">
                    Quote-First Verification
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. Centerpiece — Animated "HOW IT WORKS" Pipeline */}
        <LandingHowItWorks onSkipToGuest={onContinueGuest} />

        {/* 4. Compact Modes Comparison + Formal Privacy Footer */}
        <section
          id="modes"
          aria-labelledby="modes-heading"
          className="scroll-mt-16 mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20"
        >
          <div className="flex flex-col gap-2 pb-8">
            <p className="br-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6E6158]">
              Modes
            </p>
            <h2
              id="modes-heading"
              className="text-2xl font-semibold tracking-[-0.03em] text-[#2C221B] sm:text-3xl"
            >
              Choose the workspace that fits your session.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Guest Mode Card */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#D6CCC2] bg-[#EDE0D4] p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#D6CCC2] pb-3.5">
                  <h3 className="text-base font-semibold text-[#2C221B]">
                    Guest Mode
                  </h3>
                  <span className="br-mono rounded-md border border-[#B08968]/60 bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-medium text-[#56483E]">
                    Browser Storage
                  </span>
                </div>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm leading-relaxed text-[#56483E]">
                  {GUEST_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-[#7F5539]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={onContinueGuest}
                className="br-focus inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#B08968] bg-[#F5EBE0] px-5 text-sm font-semibold text-[#2C221B] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#7F5539] hover:bg-[#E6CCB2] active:scale-[0.98]"
              >
                Continue as Guest
                <ArrowRight className="size-4 text-[#7F5539]" aria-hidden="true" />
              </button>
            </div>

            {/* Signed-In Dashboard Card */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#7F5539] bg-[#F5EBE0] p-6 shadow-[0_8px_24px_rgba(127,85,57,0.08)] sm:p-7">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#D6CCC2] pb-3.5">
                  <h3 className="text-base font-semibold text-[#2C221B]">
                    Signed-In Dashboard
                  </h3>
                  <span className="br-mono rounded-md border border-[#7F5539] bg-[#7F5539] px-2 py-0.5 text-[11px] font-medium text-[#F5EBE0]">
                    Supabase Sync
                  </span>
                </div>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm leading-relaxed text-[#56483E]">
                  {ACCOUNT_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-[#7F5539]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="br-focus inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#7F5539] bg-[#7F5539] px-5 text-sm font-semibold text-[#F5EBE0] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#9C6644] hover:bg-[#9C6644] active:scale-[0.98]"
              >
                {signedIn ? "Open Workspace" : "Sign In"}
              </button>
            </div>
          </div>
          {!signedIn && (
            <p className="mt-5 text-center text-xs text-[#6E6158]">
              New to BriefReady?{" "}
              <button
                type="button"
                onClick={onSignUp}
                className="br-focus rounded-md px-1 py-0.5 font-semibold text-[#7F5539] underline decoration-[#B08968] underline-offset-4 transition-colors duration-150 hover:text-[#9C6644]"
              >
                Create an account
              </button>
            </p>
          )}
        </section>
      </main>

      {/* Formal Privacy & Data Handling Footer */}
      <footer className="border-t border-[#D6CCC2] bg-[#EDEDE9]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-start sm:justify-between sm:px-8">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#2C221B]">
            <BrandMark className="size-7" />
            <span>BriefReady</span>
          </div>
          <div className="flex max-w-2xl items-start gap-2.5 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-4 py-3 text-xs leading-relaxed text-[#56483E]">
            <LockKeyhole
              className="mt-0.5 size-4 shrink-0 text-[#7F5539]"
              aria-hidden="true"
            />
            <p>
              Submitted messages are sent to the Gemini API for processing.
              Exclude passwords, NDAs, and sensitive personal identifiers prior
              to submission. Guest drafts persist solely in this browser;
              signed-in project versions persist in Supabase when configured.
              Review all outputs manually before sending to a client.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
