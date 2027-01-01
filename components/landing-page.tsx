"use client";

import { FileText, MessageSquareText, ScanLine } from "lucide-react";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";

const steps = [
  { icon: MessageSquareText, title: "Add a request", body: "Paste a conversation, upload a document or record a voice note." },
  { icon: ScanLine, title: "Check the scope", body: "Trace each item to the client’s words and flag anything unclear." },
  { icon: FileText, title: "Prepare your brief", body: "Ask follow-up questions, add answers and download the agreed scope." },
];

export function LandingPage({ onContinueGuest, onSignIn, signedIn, onSignUp }: {
  onContinueGuest: () => void;
  onSignIn: () => void;
  signedIn: boolean;
  onSignUp: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-10">
      <header className="flex items-center justify-between gap-3 border-b border-[#e9dcd2] py-5">
        <div className="flex items-center gap-2 text-lg font-bold tracking-tight"><BrandMark /> BriefReady</div>
        <nav className="flex items-center gap-5 text-sm">
          <a href="#how-it-works" className="br-focus hidden sm:block">How it works</a>
          {!signedIn && <Button size="sm" onClick={onSignUp}>Create account</Button>}
        </nav>
      </header>
      <main id="main-content">
        <section className="grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <h1 className="max-w-[17ch] text-[clamp(2.35rem,5vw,4.4rem)] font-semibold leading-[1.06] tracking-[-0.055em]">
              Turn client messages into a <span className="br-title-accent">clear project brief.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#574335] sm:text-lg">
              See what’s included, what’s out of scope and what to ask before you quote.
            </p>
            <div id="compare-modes" className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Button variant="primary" size="lg" onClick={onContinueGuest}>Continue as guest</Button>
                <p className="text-sm leading-relaxed text-[#655449]">Start without an account. Your draft stays in this browser.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Button variant="secondary" size="lg" onClick={onSignIn}>{signedIn ? "Open workspace" : "Sign in"}</Button>
                <p className="text-sm leading-relaxed text-[#655449]">Save projects, compare versions and share briefs for review.</p>
              </div>
            </div>
          </div>
          <svg aria-hidden="true" viewBox="0 0 360 310" className="br-art hidden w-full lg:block">
            <ellipse cx="183" cy="271" rx="133" ry="14" fill="#ead7c4"/>
            <rect x="65" y="53" width="190" height="212" rx="16" transform="rotate(-12 160 159)" fill="#b86b35"/>
            <g transform="rotate(6 184 147)">
              <rect x="96" y="30" width="182" height="234" rx="14" fill="#ffffff" stroke="#542e1a" strokeWidth="3"/>
              <path d="M122 68h72M122 84h122" stroke="#542e1a" strokeWidth="8" strokeLinecap="round"/>
              {[120,162,204].map(y => <g key={y} transform={`translate(120 ${y})`}>
                <rect width="20" height="20" rx="6" fill="#d6ebe3"/>
                <path d="M5 10l4 4 7-9" stroke="#246150" strokeWidth="2.5" fill="none"/>
                <path d="M36 5h84M36 16h52" stroke="#d9c6b7" strokeWidth="5" strokeLinecap="round"/>
              </g>)}
            </g>
            <path d="M246 144h61a20 20 0 0120 20v28a20 20 0 01-20 20h-35l-27 20v-20a20 20 0 01-19-20v-28a20 20 0 0120-20" fill="#68371f"/>
            <path d="M256 177h42" stroke="#fff" strokeWidth="8" strokeDasharray="1 19" strokeLinecap="round"/>
          </svg>
        </section>
        <section id="how-it-works" className="border-t border-[#e9dcd2] py-9">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }) => (
              <li className="br-paper rounded-2xl p-5" key={title}>
                <h3 className="flex items-center gap-3 font-semibold"><Icon className="size-5 text-[#206050]" aria-hidden="true" />{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#574335]">{body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="pb-8 text-sm leading-relaxed text-[#574335]">
        Remove sensitive information before submitting messages to AI.
      </footer>
    </div>
  );
}
