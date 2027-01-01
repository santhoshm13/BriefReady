"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  MinusCircle,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

type StageIndex = 0 | 1 | 2 | 3;

const STAGES = [
  {
    id: 0 as StageIndex,
    code: "01",
    label: "Pre-Check & Index",
    title: "Raw text splits into indexed, flagged lines",
    caption:
      "Before calling the model, plain code assigns immutable line IDs and marks vague modifiers and negation cues directly on the source text.",
  },
  {
    id: 1 as StageIndex,
    code: "02",
    label: "Quote-First Extraction",
    title: "Every requirement starts with an exact quote",
    caption:
      "Claims are mapped into the BriefReady schema. Verbatim text from S1 enters each card first; only then is a status label assigned.",
  },
  {
    id: 2 as StageIndex,
    code: "03",
    label: "Deterministic Guardrail",
    title: "TypeScript verification intercepts false confirmations",
    caption:
      "When a simulated draft mistakenly confirms online payments, deterministic checking scans line S2, spots “NOT”, and reclassifies the claim before you see it.",
  },
  {
    id: 3 as StageIndex,
    code: "04",
    label: "Human Review & Handoff",
    title: "Two explicit destinations, zero automated sending",
    caption:
      "Verified scope stays with the developer as an editable brief. Unresolved items become copy-ready questions marked illustrative until the client replies.",
  },
] as const;

const AUTO_PLAY_MS = 4600;
const SCROLL_THRESHOLDS = [0.24, 0.5, 0.76];

export function LandingHowItWorks({
  onSkipToGuest,
}: {
  onSkipToGuest: () => void;
}) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const progressBarRef = React.useRef<HTMLDivElement>(null);
  const scrollLockRef = React.useRef(false);
  const scrollUnlockTimerRef = React.useRef<number | null>(null);
  const activeStageRef = React.useRef<StageIndex>(0);

  const [activeStage, setActiveStage] = React.useState<StageIndex>(0);
  const [playing, setPlaying] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [copyReady, setCopyReady] = React.useState(false);

  // Sync reduced-motion preference cleanly on client
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setPlaying(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  React.useEffect(() => {
    activeStageRef.current = activeStage;
  }, [activeStage]);

  const applyStage = React.useCallback((next: StageIndex) => {
    activeStageRef.current = next;
    setActiveStage(next);
    if (next !== 3) setCopyReady(false);
  }, []);

  // Register GSAP plugins & drive scroll progression on desktop (lg+)
  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      gsap.registerPlugin(ScrollTrigger, useGSAP);

      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: "(min-width: 1024px)",
          reduceMotion: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          const { isDesktop, reduceMotion: prefersReduced } =
            context.conditions ?? {};

          if (!isDesktop || prefersReduced || !trackRef.current) return;

          ScrollTrigger.create({
            trigger: trackRef.current,
            start: "top top+=72",
            end: "bottom bottom-=40",
            onUpdate: (self) => {
              if (progressBarRef.current) {
                gsap.set(progressBarRef.current, {
                  scaleX: Math.max(0.08, self.progress),
                });
              }
              if (scrollLockRef.current) return;
              const p = self.progress;
              const next: StageIndex =
                p < SCROLL_THRESHOLDS[0]
                  ? 0
                  : p < SCROLL_THRESHOLDS[1]
                    ? 1
                    : p < SCROLL_THRESHOLDS[2]
                      ? 2
                      : 3;
              if (next !== activeStageRef.current) {
                setPlaying(false);
                applyStage(next);
              }
            },
          });
        },
      );

      return () => {
        mm.revert();
      };
    },
    { scope: trackRef },
  );

  // Animate stage-specific choreography cleanly with GPU-friendly props
  useGSAP(
    () => {
      const root = stageRef.current;
      if (!root) return;

      // Update progress bar directly when not actively scrolled via ScrollTrigger
      if (progressBarRef.current) {
        gsap.to(progressBarRef.current, {
          scaleX: (activeStage + 1) / STAGES.length,
          duration: reducedMotion ? 0 : 0.35,
          ease: "power2.out",
          overwrite: "auto",
        });
      }

      const showInstant = reducedMotion;

      // Reset copy-ready indicator on stage 4 entry
      let copyTimer: number | undefined;

      if (activeStage === 0) {
        const tl = gsap.timeline({
          defaults: {
            duration: showInstant ? 0 : 0.42,
            ease: "power3.out",
          },
        });
        gsap.set(".s1-row", { clearProps: "transform,opacity" });
        tl.fromTo(
          ".s1-row-1",
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: showInstant ? 0 : 0.36 },
          0,
        )
          .fromTo(
            ".s1-row-2",
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: showInstant ? 0 : 0.38 },
            showInstant ? 0 : 0.14,
          )
          .fromTo(
            ".s1-idx",
            { opacity: 0, x: -8 },
            { opacity: 1, x: 0, stagger: showInstant ? 0 : 0.12 },
            showInstant ? 0 : 0.12,
          )
          .fromTo(
            ".s1-underline",
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: showInstant ? 0 : 0.46,
              stagger: showInstant ? 0 : 0.14,
              ease: "power2.out",
            },
            showInstant ? 0 : 0.34,
          )
          .fromTo(
            ".s1-flag",
            { opacity: 0, y: 8 },
            {
              opacity: 1,
              y: 0,
              duration: showInstant ? 0 : 0.32,
              stagger: showInstant ? 0 : 0.08,
            },
            showInstant ? 0 : 0.56,
          );
      }

      if (activeStage === 1) {
        const paths = root.querySelectorAll<SVGPathElement>(".s2-connector");
        paths.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, {
            strokeDasharray: len,
            strokeDashoffset: showInstant ? 0 : len,
          });
        });

        const tl = gsap.timeline({
          defaults: {
            duration: showInstant ? 0 : 0.4,
            ease: "power3.out",
          },
        });
        tl.fromTo(
          ".s2-source",
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: showInstant ? 0 : 0.28 },
          0,
        )
          .to(
            ".s2-connector",
            {
              strokeDashoffset: 0,
              duration: showInstant ? 0 : 0.55,
              stagger: showInstant ? 0 : 0.1,
              ease: "power2.inOut",
            },
            showInstant ? 0 : 0.12,
          )
          .fromTo(
            ".s2-card",
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              stagger: showInstant ? 0 : 0.1,
              duration: showInstant ? 0 : 0.34,
            },
            showInstant ? 0 : 0.28,
          )
          .fromTo(
            ".s2-quote",
            { opacity: 0, x: -10 },
            {
              opacity: 1,
              x: 0,
              stagger: showInstant ? 0 : 0.1,
              duration: showInstant ? 0 : 0.32,
            },
            showInstant ? 0 : 0.52,
          )
          .fromTo(
            ".s2-status",
            { opacity: 0, y: 6 },
            {
              opacity: 1,
              y: 0,
              stagger: showInstant ? 0 : 0.08,
              duration: showInstant ? 0 : 0.26,
            },
            showInstant ? 0 : 0.8,
          );
      }

      if (activeStage === 2) {
        const tl = gsap.timeline({
          defaults: {
            duration: showInstant ? 0 : 0.38,
            ease: "power2.out",
          },
        });

        if (showInstant) {
          gsap.set(".s3-scan", { opacity: 0, scaleX: 0 });
          gsap.set(".s3-naive", { opacity: 0.72, y: 0 });
          gsap.set(".s3-strike", { scaleX: 1 });
          gsap.set(".s3-not-cue", { scaleX: 1 });
          gsap.set(".s3-intercepted", { opacity: 1, y: 0, x: 0 });
          gsap.set(".s3-verdict", { opacity: 1, y: 0 });
          return;
        }

        // Start with naive AI draft visible, then scan & intercept
        tl.fromTo(
          ".s3-source",
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.26 },
          0,
        )
          .fromTo(
            ".s3-naive",
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.32 },
            0.08,
          )
          .set(".s3-scan", { opacity: 0, y: -4, scaleX: 1 }, 0.42)
          .to(".s3-scan", { opacity: 1, duration: 0.1 }, 0.44)
          .to(
            ".s3-scan",
            { y: 68, duration: 0.62, ease: "power1.inOut" },
            0.48,
          )
          .fromTo(
            ".s3-not-cue",
            { scaleX: 0 },
            { scaleX: 1, duration: 0.34, ease: "power2.out" },
            0.76,
          )
          .to(".s3-scan", { opacity: 0, duration: 0.16 }, 1.1)
          .fromTo(
            ".s3-strike",
            { scaleX: 0 },
            { scaleX: 1, duration: 0.32, ease: "power3.out" },
            1.02,
          )
          .to(
            ".s3-naive",
            { opacity: 0.62, duration: 0.28 },
            1.16,
          )
          .fromTo(
            ".s3-intercepted",
            { opacity: 0, y: -14, x: -6 },
            { opacity: 1, y: 0, x: 0, duration: 0.44, ease: "power3.out" },
            1.22,
          )
          .fromTo(
            ".s3-verdict",
            { opacity: 0, y: 8 },
            { opacity: 1, y: 0, duration: 0.32 },
            1.44,
          );
      }

      if (activeStage === 3) {
        const paths = root.querySelectorAll<SVGPathElement>(".s4-branch");
        paths.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, {
            strokeDasharray: len,
            strokeDashoffset: showInstant ? 0 : len,
          });
        });

        const tl = gsap.timeline({
          defaults: {
            duration: showInstant ? 0 : 0.38,
            ease: "power3.out",
          },
        });
        tl.fromTo(
          ".s4-hub",
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: showInstant ? 0 : 0.28 },
          0,
        )
          .to(
            ".s4-branch",
            {
              strokeDashoffset: 0,
              duration: showInstant ? 0 : 0.5,
              stagger: showInstant ? 0 : 0.08,
              ease: "power2.inOut",
            },
            showInstant ? 0 : 0.14,
          )
          .fromTo(
            ".s4-dest",
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              stagger: showInstant ? 0 : 0.12,
              duration: showInstant ? 0 : 0.36,
            },
            showInstant ? 0 : 0.34,
          );

        if (!showInstant) {
          copyTimer = window.setTimeout(() => setCopyReady(true), 1150);
        } else {
          copyTimer = window.setTimeout(() => setCopyReady(true), 0);
        }
      }

      return () => {
        if (copyTimer) window.clearTimeout(copyTimer);
      };
    },
    { scope: stageRef, dependencies: [activeStage, reducedMotion], revertOnUpdate: true },
  );

  // Auto-play interval when user enables Play
  React.useEffect(() => {
    if (!playing || reducedMotion) return;
    const id = window.setInterval(() => {
      const next = ((activeStageRef.current + 1) % STAGES.length) as StageIndex;
      applyStage(next);
    }, AUTO_PLAY_MS);
    return () => window.clearInterval(id);
  }, [playing, reducedMotion, applyStage]);

  // Clean up unlock timer on unmount
  React.useEffect(() => {
    return () => {
      if (scrollUnlockTimerRef.current) {
        window.clearTimeout(scrollUnlockTimerRef.current);
      }
    };
  }, []);

  function selectStage(next: StageIndex) {
    setPlaying(false);
    applyStage(next);
    // Briefly lock scroll overrides so clicking a step feels decisive
    scrollLockRef.current = true;
    if (scrollUnlockTimerRef.current) {
      window.clearTimeout(scrollUnlockTimerRef.current);
    }
    scrollUnlockTimerRef.current = window.setTimeout(() => {
      scrollLockRef.current = false;
    }, 1200);
  }

  function togglePlay() {
    if (reducedMotion) return;
    setPlaying((prev) => {
      const next = !prev;
      scrollLockRef.current = next;
      return next;
    });
  }

  const current = STAGES[activeStage];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-16 border-y border-[#D6CCC2] bg-[#EDEDE9]"
    >
      {/* Tall scroll track on desktop only — zero overflow-hidden on sticky ancestors */}
      <div
        ref={trackRef}
        className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:min-h-[280vh] lg:py-0"
      >
        <div className="lg:sticky lg:top-[4.75rem] lg:flex lg:min-h-[calc(100dvh-4.75rem)] lg:flex-col lg:justify-center lg:py-8">
          {/* Header Row: Section title + dual controls */}
          <div className="flex flex-col gap-5 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="br-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6E6158]">
                How It Works · Illustrative Example
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#2C221B] sm:text-3xl"
              >
                Four steps from raw message to quote-ready scope.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Step selector pill bar */}
              <div
                role="tablist"
                aria-label="Pipeline stages"
                className="inline-flex items-center rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] p-1"
              >
                {STAGES.map((stage) => {
                  const selected = activeStage === stage.id;
                  return (
                    <button
                      key={stage.code}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls="br-lp-pipeline-stage"
                      onClick={() => selectStage(stage.id)}
                      className={`br-focus br-mono min-h-9 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] ${
                        selected
                          ? "bg-[#7F5539] text-[#F5EBE0] shadow-[0_2px_8px_rgba(127,85,57,0.22)]"
                          : "text-[#56483E] hover:bg-[#E6CCB2] hover:text-[#2C221B]"
                      }`}
                    >
                      {stage.code}
                    </button>
                  );
                })}
              </div>

              {/* Play / Pause toggle */}
              <button
                type="button"
                aria-pressed={playing}
                disabled={reducedMotion}
                onClick={togglePlay}
                className="br-focus inline-flex min-h-[2.875rem] items-center gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3.5 text-xs font-semibold text-[#2C221B] transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[#B08968] hover:bg-[#E6CCB2] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {playing ? (
                  <>
                    <Pause className="size-3.5 text-[#7F5539]" aria-hidden="true" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="size-3.5 text-[#7F5539]" aria-hidden="true" />
                    Play
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interactive Stage Frame */}
          <div
            ref={stageRef}
            id="br-lp-pipeline-stage"
            role="tabpanel"
            aria-label={`Stage ${current.code}: ${current.label}`}
            className="br-lp-stage rounded-2xl border border-[#D6CCC2] bg-[#F5EBE0] p-5 sm:p-7"
          >
            {/* Hairline Progress Track */}
            <div className="mb-6 flex items-center gap-4">
              <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#DDB892]/55">
                <div
                  ref={progressBarRef}
                  className="h-full origin-left rounded-full bg-[#7F5539]"
                  style={{
                    transform: `scaleX(${(activeStage + 1) / STAGES.length})`,
                  }}
                />
              </div>
              <span className="br-mono shrink-0 text-[11px] font-medium text-[#6E6158]">
                Stage {current.code} / 04
              </span>
            </div>

            {/* Stage Copy Header */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-4">
                <p className="br-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#9C6644]">
                  {current.code} · {current.label}
                </p>
                <h3 className="mt-2 text-lg font-semibold leading-snug tracking-[-0.02em] text-[#2C221B] sm:text-xl">
                  {current.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#56483E]">
                  {current.caption}
                </p>

                {/* Vertical Stage Legend */}
                <ol className="mt-6 hidden flex-col gap-1 border-t border-[#D6CCC2] pt-4 lg:flex">
                  {STAGES.map((s) => {
                    const active = activeStage === s.id;
                    const done = s.id < activeStage;
                    return (
                      <li key={s.code}>
                        <button
                          type="button"
                          onClick={() => selectStage(s.id)}
                          className={`br-focus flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-[background-color,color] duration-150 ${
                            active
                              ? "bg-[#EDE0D4] font-semibold text-[#2C221B]"
                              : "text-[#6E6158] hover:bg-[#EDE0D4]/60 hover:text-[#2C221B]"
                          }`}
                        >
                          <span
                            className={`br-mono inline-flex size-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold ${
                              active
                                ? "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]"
                                : done
                                  ? "border-[#B08968] bg-[#E6CCB2] text-[#2C221B]"
                                  : "border-[#D6CCC2] bg-[#F5EBE0] text-[#6E6158]"
                            }`}
                          >
                            {s.code}
                          </span>
                          <span>{s.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Animated Visual Canvas */}
              <div className="min-h-[300px] rounded-xl border border-[#D6CCC2] bg-[#EDE0D4] p-4 sm:min-h-[340px] sm:p-6 lg:col-span-8">
                {/* STAGE 01: Pre-Check & Line Index */}
                {activeStage === 0 && (
                  <div className="flex h-full flex-col justify-between gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2] pb-3">
                      <span className="br-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6E6158]">
                        Input · Illustrative Client Message
                      </span>
                      <span className="rounded-md border border-[#B08968]/50 bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-medium text-[#56483E]">
                        Client-side lexical scan
                      </span>
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="s1-row s1-row-1 flex items-start gap-3 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4">
                        <span className="s1-idx br-mono mt-0.5 inline-flex shrink-0 items-center rounded-md border border-[#7F5539] bg-[#EDE0D4] px-2 py-0.5 text-xs font-semibold text-[#7F5539]">
                          S1
                        </span>
                        <p className="text-sm leading-relaxed text-[#2C221B] sm:text-[15px]">
                          &ldquo;Build a{" "}
                          <span className="relative inline-block font-medium">
                            modern
                            <span
                              aria-hidden="true"
                              className="s1-underline pointer-events-none absolute inset-x-0 -bottom-0.5 h-[3px] origin-left rounded-full bg-[#DDB892]"
                            />
                          </span>{" "}
                          website for my bakery with a menu page{" "}
                          <span className="relative inline-block font-medium">
                            quickly
                            <span
                              aria-hidden="true"
                              className="s1-underline pointer-events-none absolute inset-x-0 -bottom-0.5 h-[3px] origin-left rounded-full bg-[#DDB892]"
                            />
                          </span>
                          .&rdquo;
                        </p>
                      </div>

                      <div className="s1-row s1-row-2 flex items-start gap-3 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4">
                        <span className="s1-idx br-mono mt-0.5 inline-flex shrink-0 items-center rounded-md border border-[#9C6644] bg-[#E6CCB2] px-2 py-0.5 text-xs font-semibold text-[#7F5539]">
                          S2
                        </span>
                        <p className="text-sm leading-relaxed text-[#2C221B] sm:text-[15px]">
                          &ldquo;We do{" "}
                          <span className="relative inline-block font-semibold text-[#7F5539]">
                            NOT
                            <span
                              aria-hidden="true"
                              className="s1-underline pointer-events-none absolute inset-x-0 -bottom-0.5 h-[3px] origin-left rounded-full bg-[#9C6644]"
                            />
                          </span>{" "}
                          need online payments yet.&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="s1-flag inline-flex items-center gap-1.5 rounded-lg border border-dotted border-[#9C6644] bg-[#E6CCB2] px-2.5 py-1 text-xs font-medium text-[#2C221B]">
                        <HelpCircle className="size-3.5 text-[#9C6644]" aria-hidden="true" />
                        2 vague modifiers (&ldquo;modern&rdquo;, &ldquo;quickly&rdquo;)
                      </span>
                      <span className="s1-flag inline-flex items-center gap-1.5 rounded-lg border border-[#9C6644] bg-[#D5BDAF] px-2.5 py-1 text-xs font-medium text-[#2C221B]">
                        <AlertTriangle className="size-3.5 text-[#7F5539]" aria-hidden="true" />
                        1 negation cue (&ldquo;NOT&rdquo; in S2)
                      </span>
                      <span className="s1-flag inline-flex items-center gap-1.5 rounded-lg border border-[#B08968] bg-[#F5EBE0] px-2.5 py-1 text-xs font-medium text-[#56483E]">
                        <span className="br-mono font-semibold text-[#7F5539]">2</span> indexed lines
                      </span>
                    </div>
                  </div>
                )}

                {/* STAGE 02: Quote-First Extraction */}
                {activeStage === 1 && (
                  <div className="flex h-full flex-col justify-between gap-4">
                    <div className="flex flex-col">
                      {/* Source strip */}
                      <div className="s2-source flex flex-wrap items-center gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3.5 py-2.5">
                        <span className="br-mono inline-flex items-center rounded border border-[#7F5539] bg-[#EDE0D4] px-1.5 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                          S1
                        </span>
                        <span className="text-xs text-[#2C221B]">
                          &ldquo;Build a modern website for my bakery with a menu page quickly.&rdquo;
                        </span>
                      </div>

                      {/* SVG Connectors — flush against source & cards */}
                      <svg
                        viewBox="0 0 600 40"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="hidden h-10 w-full sm:block"
                        fill="none"
                      >
                        <path
                          className="s2-connector"
                          d="M 96 0 C 96 20, 96 20, 96 40"
                          stroke="#B08968"
                          strokeWidth="1.75"
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          className="s2-connector"
                          d="M 180 0 C 180 22, 300 18, 300 40"
                          stroke="#B08968"
                          strokeWidth="1.75"
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          className="s2-connector"
                          d="M 260 0 C 260 18, 504 18, 504 40"
                          stroke="#9C6644"
                          strokeWidth="1.75"
                          strokeDasharray="4 3"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>

                      {/* Schema Cards */}
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-0 sm:grid-cols-3">
                      <div className="s2-card flex flex-col justify-between gap-3 rounded-xl border border-[#7F5539] bg-[#F5EBE0] p-3.5">
                        <div>
                          <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E6158]">
                            Deliverables
                          </p>
                          <p className="s2-quote mt-2 rounded-lg border border-[#D6CCC2] bg-[#EDE0D4] px-2.5 py-2 text-xs leading-snug text-[#2C221B]">
                            <span className="br-mono mr-1 text-[10px] font-semibold text-[#7F5539]">
                              S1
                            </span>
                            &ldquo;website for my bakery&rdquo;
                          </p>
                        </div>
                        <span className="s2-status inline-flex w-fit items-center gap-1 rounded-md border border-[#7F5539] bg-[#EDE0D4] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                          Confirmed
                        </span>
                      </div>

                      <div className="s2-card flex flex-col justify-between gap-3 rounded-xl border border-[#7F5539] bg-[#F5EBE0] p-3.5">
                        <div>
                          <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E6158]">
                            Core Features
                          </p>
                          <p className="s2-quote mt-2 rounded-lg border border-[#D6CCC2] bg-[#EDE0D4] px-2.5 py-2 text-xs leading-snug text-[#2C221B]">
                            <span className="br-mono mr-1 text-[10px] font-semibold text-[#7F5539]">
                              S1
                            </span>
                            &ldquo;menu page&rdquo;
                          </p>
                        </div>
                        <span className="s2-status inline-flex w-fit items-center gap-1 rounded-md border border-[#7F5539] bg-[#EDE0D4] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                          Confirmed
                        </span>
                      </div>

                      <div className="s2-card flex flex-col justify-between gap-3 rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] p-3.5">
                        <div>
                          <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#56483E]">
                            Timeline
                          </p>
                          <p className="s2-quote mt-2 rounded-lg border border-[#B08968]/50 bg-[#F5EBE0] px-2.5 py-2 text-xs leading-snug text-[#2C221B]">
                            <span className="br-mono mr-1 text-[10px] font-semibold text-[#9C6644]">
                              S1
                            </span>
                            &ldquo;quickly&rdquo;
                          </p>
                        </div>
                        <span className="s2-status inline-flex w-fit items-center gap-1 rounded-md border border-dotted border-[#9C6644] bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-semibold text-[#9C6644]">
                          <HelpCircle className="size-3.5" aria-hidden="true" />
                          Unclear
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 text-[11px] text-[#56483E]">
                      Schema-constrained extraction attaches an exact line quote before any status badge is permitted.
                    </p>
                    </div>
                  </div>
                )}

                {/* STAGE 03: Deterministic Guardrail (Hero Beat) */}
                {activeStage === 2 && (
                  <div className="flex h-full flex-col justify-between gap-4">
                    {/* Source line S2 with negation emphasis */}
                    <div className="s3-source flex flex-wrap items-center gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3.5 py-2.5">
                      <span className="br-mono inline-flex items-center rounded border border-[#9C6644] bg-[#E6CCB2] px-1.5 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                        S2
                      </span>
                      <span className="text-xs text-[#2C221B] sm:text-[13px]">
                        &ldquo;We do{" "}
                        <span className="relative inline-block px-0.5 font-semibold text-[#7F5539]">
                          NOT
                          <span
                            aria-hidden="true"
                            className="s3-not-cue pointer-events-none absolute inset-x-0 -bottom-0.5 h-[3px] origin-left rounded-full bg-[#9C6644]"
                          />
                        </span>{" "}
                        need online payments yet.&rdquo;
                      </span>
                    </div>

                    {/* Naive draft card with TypeScript scan line */}
                    <div className="relative overflow-hidden rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4">
                      <div
                        aria-hidden="true"
                        className="s3-scan pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-left bg-[#9C6644] shadow-[0_0_12px_rgba(156,102,68,0.55)]"
                        style={{ opacity: 0 }}
                      />
                      <div className="s3-naive flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E6158]">
                            Simulated Draft Before Code Check
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#2C221B]">
                            Online Payments
                          </p>
                        </div>
                        <span className="relative inline-flex items-center gap-1 rounded-md border border-[#B08968] bg-[#EDE0D4] px-2.5 py-1 text-xs font-semibold text-[#56483E]">
                          <CheckCircle2 className="size-3.5 text-[#7F5539]" aria-hidden="true" />
                          Confirmed
                          <span
                            aria-hidden="true"
                            className="s3-strike pointer-events-none absolute inset-x-1 top-1/2 h-[2px] origin-left -translate-y-1/2 bg-[#9C6644]"
                          />
                        </span>
                      </div>
                    </div>

                    {/* Intercepted safe outcome */}
                    <div className="s3-intercepted flex flex-col gap-2.5 rounded-xl border border-[#D6CCC2] border-l-[3px] border-l-[#9C6644] bg-[#E3D5CA] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7F5539]">
                          <ShieldAlert className="size-4" aria-hidden="true" />
                          TypeScript Verification Intercept
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#9C6644] bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                          Blocked for Review
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#2C221B]">
                        <span className="font-semibold">Online Payments</span>
                        <ArrowRight className="size-3.5 text-[#6E6158]" aria-hidden="true" />
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#B08968] bg-[#D5BDAF] px-2 py-0.5 text-[11px] font-semibold text-[#2C221B]">
                          <MinusCircle className="size-3.5 text-[#56483E]" aria-hidden="true" />
                          Out of Scope / Later
                        </span>
                      </div>
                    </div>

                    <p className="s3-verdict br-mono text-[11px] leading-relaxed text-[#56483E]">
                      RULE: Negation token (&ldquo;NOT&rdquo;) adjacent to cited phrase in S2. Excluded from Confirmed Scope.
                    </p>
                  </div>
                )}

                {/* STAGE 04: Human Review & Manual Handoff */}
                {activeStage === 3 && (
                  <div className="flex h-full flex-col justify-center">
                    <div className="s4-hub flex items-center justify-between rounded-xl border border-[#7F5539] bg-[#F5EBE0] px-4 py-2.5">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#2C221B]">
                        <ShieldCheck className="size-4 text-[#7F5539]" aria-hidden="true" />
                        Verified Output · Ready for Human Review
                      </span>
                      <span className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E6158]">
                        No Auto-Send
                      </span>
                    </div>

                    {/* Branch SVG — flush against hub & destination cards */}
                    <svg
                      viewBox="0 0 600 36"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="hidden h-9 w-full sm:block"
                      fill="none"
                    >
                      <path
                        className="s4-branch"
                        d="M 300 0 C 300 18, 148 16, 148 36"
                        stroke="#7F5539"
                        strokeWidth="1.75"
                        vectorEffect="non-scaling-stroke"
                      />
                      <path
                        className="s4-branch"
                        d="M 300 0 C 300 18, 452 16, 452 36"
                        stroke="#9C6644"
                        strokeWidth="1.75"
                        strokeDasharray="4 3"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-0 sm:grid-cols-2">
                      {/* Developer side */}
                      <div className="s4-dest flex flex-col gap-2.5 rounded-xl border border-[#7F5539] bg-[#F5EBE0] p-4">
                        <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7F5539]">
                          Stays With Developer
                        </p>
                        <p className="text-sm font-semibold text-[#2C221B]">
                          Editable &ldquo;To be confirmed&rdquo; Brief
                        </p>
                        <ul className="flex flex-col gap-1.5 text-xs text-[#56483E]">
                          <li className="flex items-center gap-2 rounded-lg bg-[#EDE0D4] px-2.5 py-1.5">
                            <ShieldCheck className="size-3.5 shrink-0 text-[#7F5539]" aria-hidden="true" />
                            <span>Bakery website &amp; menu page (S1)</span>
                          </li>
                          <li className="flex items-center gap-2 rounded-lg bg-[#E6CCB2]/75 px-2.5 py-1.5">
                            <HelpCircle className="size-3.5 shrink-0 text-[#9C6644]" aria-hidden="true" />
                            <span>Launch date — To be confirmed</span>
                          </li>
                          <li className="flex items-center gap-2 rounded-lg bg-[#D5BDAF]/80 px-2.5 py-1.5">
                            <MinusCircle className="size-3.5 shrink-0 text-[#56483E]" aria-hidden="true" />
                            <span>Online payments — Later (S2)</span>
                          </li>
                        </ul>
                      </div>

                      {/* Client manual copy side */}
                      <div className="s4-dest flex flex-col justify-between gap-3 rounded-xl border border-[#B08968] bg-[#F5EBE0] p-4">
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <p className="br-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9C6644]">
                              Manual Copy to Client
                            </p>
                            <span className="rounded border border-dotted border-[#9C6644] bg-[#E6CCB2] px-1.5 py-0.5 text-[10px] font-medium text-[#2C221B]">
                              Illustrative — not agreed yet
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#2C221B]">
                            When do you need the bakery website live?
                          </p>
                          <div className="grid gap-1 text-[11px] text-[#56483E]">
                            <div className="rounded-md border border-[#D6CCC2] bg-[#EDE0D4] px-2 py-1">
                              <span className="br-mono mr-1 font-semibold text-[#7F5539]">A</span>
                              Within 2 weeks (fixed launch date)
                            </div>
                            <div className="rounded-md border border-[#D6CCC2] bg-[#EDE0D4] px-2 py-1">
                              <span className="br-mono mr-1 font-semibold text-[#7F5539]">B</span>
                              Within 4–6 weeks (standard schedule)
                            </div>
                            <div className="rounded-md border border-[#D6CCC2] bg-[#EDE0D4] px-2 py-1">
                              <span className="br-mono mr-1 font-semibold text-[#7F5539]">C</span>
                              Flexible — specify target date
                            </div>
                          </div>
                        </div>
                        <div
                          className={`inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-[background-color,border-color,color] duration-200 ${
                            copyReady
                              ? "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]"
                              : "border-[#D6CCC2] bg-[#EDE0D4] text-[#56483E]"
                          }`}
                        >
                          <ClipboardCheck className="size-3.5" aria-hidden="true" />
                          {copyReady ? "Ready to copy manually" : "Preparing client prompt"}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer escape hatch inside sticky stage */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D6CCC2] pt-4 text-xs">
              <p className="text-[#6E6158]">
                <span className="hidden lg:inline">
                  Scroll to advance, select a stage number, or press Play.
                </span>
                <span className="lg:hidden">
                  Select a stage number or press Play to step through.
                </span>
              </p>
              <button
                type="button"
                onClick={onSkipToGuest}
                className="br-focus inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-[#7F5539] underline decoration-[#B08968] underline-offset-4 transition-colors duration-150 hover:text-[#9C6644]"
              >
                Skip to Guest Workspace
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
