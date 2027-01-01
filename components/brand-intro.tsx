"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";

const INTRO_SESSION_KEY = "briefready.intro.seen";

const BLUR_DOTS = [
  { cx: 58, cy: 62, r: 5.5, delay: 0.05, op: 0.35 },
  { cx: 80, cy: 52, r: 7.5, delay: 0.12, op: 0.5 },
  { cx: 46, cy: 90, r: 6.5, delay: 0.08, op: 0.28 },
  { cx: 70, cy: 96, r: 8.5, delay: 0.18, op: 0.58 },
  { cx: 92, cy: 76, r: 6, delay: 0.15, op: 0.42 },
  { cx: 54, cy: 124, r: 7, delay: 0.22, op: 0.38 },
  { cx: 84, cy: 132, r: 5.5, delay: 0.1, op: 0.46 },
  { cx: 68, cy: 152, r: 4.5, delay: 0.2, op: 0.28 },
];

export function BrandIntro({ onComplete }: { onComplete: () => void }) {
  const prefersReduced = useReducedMotion();
  const [exiting, setExiting] = React.useState(false);
  const doneRef = React.useRef(false);

  const finish = React.useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    delete document.documentElement.dataset.intro;
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    onComplete();
  }, [onComplete]);

  const startExit = React.useCallback(() => {
    if (exiting || doneRef.current) return;
    // Reveal the landing page underneath right as the intro overlay dissolves out.
    delete document.documentElement.dataset.intro;
    setExiting(true);
    window.setTimeout(finish, 420);
  }, [exiting, finish]);

  React.useEffect(() => {
    if (prefersReduced) {
      finish();
      return;
    }
    const timer = window.setTimeout(startExit, 2350);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        startExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [finish, prefersReduced, startExit]);

  if (prefersReduced) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="BriefReady intro"
      data-slot="brand-intro"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="br-intro-surface fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-6"
    >
      {/* Subtle ambient glow behind the mark */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="br-intro-glow pointer-events-none absolute size-[340px] rounded-full blur-3xl"
      />

      <div className="relative flex flex-col items-center gap-6">
        {/* Animated Clarifying Lens SVG: blurred dots -> sweeping magnifier -> sharp double-stroke B */}
        <svg
          viewBox="0 0 240 200"
          className="h-36 w-44 overflow-visible sm:h-44 sm:w-52"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="brIntroWash" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id="brIntroHandle" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.1" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="brIntroGlint" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="48%" stopColor="#ffffff" stopOpacity="0.7" />
              <stop offset="56%" stopColor="#ffffff" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            {/* Dynamic reveal mask synced to magnifier sweep */}
            <clipPath id="brIntroSharpClip">
              <motion.rect
                y="10"
                height="180"
                initial={{ x: 180, width: 0 }}
                animate={{ x: 112, width: 120 }}
                transition={{ duration: 1.05, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              />
            </clipPath>
          </defs>

          {/* Left vague blur wash */}
          <motion.rect
            x="38"
            y="34"
            width="74"
            height="132"
            rx="12"
            fill="url(#brIntroWash)"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Floating unfocused blur particles on the left */}
          {BLUR_DOTS.map((d, i) => (
            <motion.circle
              key={i}
              cx={d.cx}
              cy={d.cy}
              r={d.r}
              fill="#6366F1"
              initial={{ opacity: 0, scale: 0.4, x: -10 }}
              animate={{
                opacity: [0, d.op, d.op * 0.85, d.op],
                scale: [0.4, 1, 1.08, 1],
                x: [ -10, 0, 2, 0 ],
              }}
              transition={{ duration: 1.6, delay: d.delay, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}

          {/* Sharp right half: double-stroke letter "B" revealed by the lens */}
          <g clipPath="url(#brIntroSharpClip)">
            {/* Upper bowl (periwinkle #6366F1) */}
            <motion.path
              d="M112 36h42c24 0 38 14 38 32s-14 30-38 30h-42"
              stroke="#6366F1"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.path
              d="M112 52h40c13 0 21 7 21 16s-8 15-21 15h-40"
              stroke="#6366F1"
              strokeWidth="5"
              strokeOpacity="0.82"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
            />
            {/* Lower bowl (deep indigo #1E1B4B in light, crisp ivory in dark) */}
            <motion.path
              d="M112 98h48c27 0 42 15 42 34s-15 32-42 32h-48"
              className="br-intro-stroke-primary"
              strokeWidth="7.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.95, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.path
              d="M112 115h46c15 0 24 8 24 17s-9 16-24 16h-46"
              className="br-intro-stroke-primary"
              strokeWidth="5"
              strokeOpacity="0.86"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.88, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
            />
          </g>

          {/* Sweeping Magnifying Lens */}
          <motion.g
            className="br-intro-lens"
            initial={{ x: -34, y: 12, scale: 0.82, opacity: 0 }}
            animate={{
              x: [-34, 24, -6, 0],
              y: [12, -4, 2, 0],
              scale: [0.82, 1.06, 0.99, 1],
              opacity: [0, 1, 1, 1],
            }}
            transition={{
              duration: 1.4,
              times: [0, 0.46, 0.78, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {/* Handle */}
            <path
              d="M84 126L56 154"
              stroke="url(#brIntroHandle)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Outer rim + soft tinted glass */}
            <circle
              cx="106"
              cy="104"
              r="30"
              className="br-intro-lens-fill"
            />
            <circle
              cx="106"
              cy="104"
              r="30"
              className="br-intro-stroke-primary"
              strokeWidth="6.5"
            />
            {/* Inner clarity arc */}
            <path
              d="M112 85a19 19 0 0 1 13 13"
              className="br-intro-stroke-primary"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeOpacity="0.65"
            />
            {/* Specular highlight glint sweeping across glass */}
            <motion.path
              d="M89 96a19 19 0 0 1 15-12"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.95, 0.55] }}
              transition={{ duration: 0.8, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.circle
              cx="106"
              cy="104"
              r="27"
              fill="url(#brIntroGlint)"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: [0, 0.9, 0], x: [-16, 14, 24] }}
              transition={{ duration: 0.7, delay: 1.05, ease: "easeOut" }}
            />
          </motion.g>
        </svg>

        {/* Wordmark reveal */}
        <motion.div
          initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.65, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center gap-1.5 text-center"
        >
          <span
            className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl"
            translate="no"
          >
            <span className="br-intro-word-brief">Brief</span>
            <span className="text-[#6366F1]">Ready</span>
          </span>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 1.35 }}
            className="text-xs font-medium tracking-[0.01em] text-[#695951]"
          >
            From vague messages to clear briefs
          </motion.span>
        </motion.div>
      </div>

      {/* Discrete skip control */}
      <button
        type="button"
        onClick={startExit}
        className="br-focus fixed right-6 bottom-6 rounded-xl border border-[#e4d8d0] bg-[#ffffff] px-3.5 py-2 text-xs font-medium text-[#503e36] transition-colors hover:border-[#c29b80] hover:bg-[#f8efe7] hover:text-[#291913]"
      >
        Skip intro
      </button>
    </motion.div>
  );
}

export function hasSeenIntro(): boolean {
  try {
    return sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}
