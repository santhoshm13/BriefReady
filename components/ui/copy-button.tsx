"use client";

import * as React from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "./button";

export function CopyButton({
  text,
  label,
  variant = "primary",
  size = "md",
  className,
}: {
  text: string;
  label: string;
  variant?: "primary" | "secondary" | "warm";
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
        variant={copied ? "warm" : variant}
        size={size}
        disabled={!text}
        onClick={handleCopy}
        className={className}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span>{copied ? "Copied to Clipboard" : label}</span>
      </Button>
      <dialog ref={fallback} aria-labelledby="br-copy-title" className="w-[min(92vw,540px)]">
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="br-copy-title" className="text-base font-semibold text-[#2C221B]">
                Copy Manually
              </h2>
              <p className="mt-1 text-sm text-[#56483E]">
                Clipboard access is unavailable. Select and copy the text below.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => fallback.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <textarea
            aria-label="Copy text"
            readOnly
            value={text}
            className="br-field br-mono min-h-48 resize-y text-xs"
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
