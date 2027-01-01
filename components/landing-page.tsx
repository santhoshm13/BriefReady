"use client";

import { FileText, MessageSquareText, ScanLine } from "lucide-react";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";
import { StatusBadge } from "./ui/badge";
import { ThemeToggle } from "./ui/theme-toggle";

const steps = [
  {
    icon: MessageSquareText,
    title: "Add a request",
    body: "Paste any client email, chat, or voice note.",
  },
  {
    icon: ScanLine,
    title: "Check the scope",
    body: "Spot confirmed deliverables, gaps, and exclusions.",
  },
  {
    icon: FileText,
    title: "Prepare your brief",
    body: "Export clear follow-up questions and scope summary.",
  },
];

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
  return (
    <div data-slot="landing-shell" className="mx-auto max-w-6xl px-5 sm:px-10">
      <header className="flex items-center justify-between gap-3 border-b border-[#e9dcd2] py-5">
        <div className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <BrandMark />
          <span translate="no">BriefReady</span>
        </div>
        <nav className="flex items-center gap-3 text-sm sm:gap-4">
          <a href="#how-it-works" className="br-focus hidden rounded-md px-1 py-1 hover:text-[#63371f] sm:block">
            How it works
          </a>
          <ThemeToggle />
          {!signedIn && (
            <Button size="sm" onClick={onSignUp}>
              Create account
            </Button>
          )}
        </nav>
      </header>
      <main id="main-content">
        <section className="grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
          <div>
            <h1 className="max-w-[16ch] text-[clamp(2.35rem,4.8vw,4.1rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-[#291913]">
              Turn client messages into a clear project brief.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#574335] sm:text-lg">
              See what’s included, what’s out of scope, and what to ask before you quote.
            </p>
            <div id="compare-modes" className="mt-8 grid max-w-md gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Button variant="primary" size="lg" onClick={onContinueGuest}>
                  Continue as guest
                </Button>
                <p className="text-xs leading-relaxed text-[#655449]">
                  Start immediately, no sign-up required.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button variant="secondary" size="lg" onClick={onSignIn}>
                  {signedIn ? "Open workspace" : "Sign in"}
                </Button>
                <p className="text-xs leading-relaxed text-[#655449]">
                  Access saved projects and version history.
                </p>
              </div>
            </div>
          </div>

          {/* Live-style product preview replacing decorative SVG */}
          <figure
            aria-label="Example brief analysis"
            className="br-paper rounded-2xl p-5 sm:p-6"
          >
            <div className="rounded-xl border border-[#e4d8d0] bg-[#f8efe7] p-4">
              <p className="text-xs font-medium text-[#695951]">Client message</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#291913]">
                “Build a bakery website with online ordering quickly. No online payments yet.”
              </p>
            </div>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#a4d4c7]/70 bg-[#f1fbf7] px-3.5 py-2.5">
                <StatusBadge status="confirmed" />
                <span className="text-[#291913]">Bakery website &amp; ordering</span>
              </li>
              <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dab06c] bg-[#fff9ed] px-3.5 py-2.5">
                <StatusBadge status="unclear" />
                <span className="text-[#291913]">Launch timeline (“quickly”)</span>
              </li>
              <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#b9c8ed]/70 bg-[#f3f6ff] px-3.5 py-2.5">
                <StatusBadge status="excluded" label="Out of scope" />
                <span className="text-[#291913]">Online payments</span>
              </li>
            </ul>
          </figure>
        </section>

        <section id="how-it-works" className="border-t border-[#e9dcd2] py-9">
          <h2 className="text-2xl font-semibold tracking-tight text-[#291913]">How it works</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }) => (
              <li className="br-paper rounded-2xl p-5" key={title}>
                <h3 className="flex items-center gap-3 font-semibold text-[#291913]">
                  <Icon className="size-5 text-[#206050]" aria-hidden="true" />
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#574335]">{body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="pb-8 text-xs leading-relaxed text-[#655449]">
        Remove sensitive information before submitting messages to AI.
      </footer>
    </div>
  );
}
