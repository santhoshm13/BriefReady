"use client";

import * as React from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/ui/cn";

export function CopyButton({
  text,
  label,
  copiedLabel = "Copied to Clipboard",
  variant = "primary",
  size = "md",
  className,
}: {
  text: string;
  label: string;
  copiedLabel?: string;
  variant?: "primary" | "secondary" | "sapphire" | "outline";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const fallback = React.useRef<HTMLDialogElement>(null);
  const timer = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  async function handleCopy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      fallback.current?.showModal();
      fallback.current?.querySelector("textarea")?.select();
    }
  }

  return (
    <>
      <Button
        variant={copied ? "sapphire" : variant}
        size={size}
        onClick={handleCopy}
        disabled={!text}
        className={cn(
          copied && "border-sky-400/50 bg-sky-500/20 text-[#7DD3FC]",
          className,
        )}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span>{copied ? copiedLabel : label}</span>
      </Button>
      <dialog ref={fallback} aria-labelledby="br-copy-fallback-title" className="w-[min(92vw,540px)]">
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="br-copy-fallback-title" className="text-base font-semibold text-[#F5F7FA]">
                Manual Clipboard Transfer
              </h2>
              <p className="text-sm text-[#A8B3C5]">
                Automated clipboard access is unavailable in this browser context. Select and copy the content below.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={() => fallback.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#748096] transition-colors hover:bg-white/[0.06] hover:text-[#F5F7FA]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <textarea
            aria-label="Copy text"
            readOnly
            value={text}
            className="br-field-input br-mono min-h-48 resize-y text-xs"
          />
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => fallback.current?.close()}>
              Close
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
