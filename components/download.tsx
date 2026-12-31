"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import type { Review } from "@/lib/rules";
import { Button } from "./ui/button";

export function DownloadBrief({ review, title }: { review: Review; title: string }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setPending(true);
    setFailed(false);
    try {
      const { downloadBrief } = await import("@/lib/outputs/pdf");
      await downloadBrief(review, title);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button variant="secondary" size="sm" disabled={pending} onClick={download}>
        {pending ? (
          <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <Download aria-hidden="true" />
        )}
        <span>{pending ? "Exporting PDF…" : "Export PDF"}</span>
      </Button>
      {failed && (
        <p role="alert" className="text-[11px] text-[#FDA4AF]">
          PDF generation failed. Retry or copy the brief text.
        </p>
      )}
    </div>
  );
}
