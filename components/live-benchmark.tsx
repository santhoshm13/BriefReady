"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import scenarios from "@/tests/fixtures/cases.json";
import { measure } from "@/lib/ai/metrics";
import type { Finding } from "@/lib/contracts";
import { Button } from "./ui/button";
import { Pill } from "./ui/badge";

type Row = {
  id: number;
  ms: number;
  error?: string;
  findings?: Finding[];
  score?: ReturnType<typeof measure>;
};

export function LiveBenchmark() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const run = useRef<AbortController | null>(null);
  useEffect(() => () => run.current?.abort(), []);

  async function start() {
    if (run.current) return;
    const ctrl = new AbortController();
    run.current = ctrl;
    setRows([]);
    setBusy(true);
    try {
      for (const { id, input } of scenarios) {
        if (ctrl.signal.aborted) break;
        const t = Date.now();
        const row: Row = { id, ms: 0 };
        try {
          const response = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: input }),
            signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(60000)]),
          });
          const data = await response.json();
          if (id === 14 && response.status === 422 && data.error?.code === "NO_PROJECT") {
            row.findings = [];
          } else if (!response.ok) {
            row.error = data.error?.message || "Analysis failed";
          } else if (id === 14) {
            row.error = "A greeting was accepted as a project.";
          } else {
            row.findings = data.findings.filter((f: Finding) => f.status !== "missing");
            row.score = measure(id, input, data.findings);
            if (data.partial || data.blockedClaims?.length) {
              row.error = "Partial evidence. Review blocked items.";
            }
          }
          if ([429, 503].includes(response.status)) ctrl.abort();
        } catch {
          if (ctrl.signal.aborted) break;
          row.error = "Request failed or timed out.";
        }
        row.ms = Date.now() - t;
        setRows((prev) => [...prev, row]);
        if (!ctrl.signal.aborted && id !== 15) {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 5100);
            ctrl.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                resolve();
              },
              { once: true },
            );
          });
        }
      }
    } finally {
      setBusy(false);
      run.current = null;
    }
  }

  return (
    <section className="flex flex-col gap-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-[#2C221B]">Live benchmark</h4>
          <p className="text-[#56483E]">
            Sends 15 synthetic requests to Gemini using server quota. Your draft stays untouched.
          </p>
        </div>
        <Button
          variant={busy ? "destructive" : "secondary"}
          size="xs"
          onClick={() => (busy ? run.current?.abort() : start())}
        >
          {busy ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span>{busy ? "Stop benchmark" : "Run live benchmark"}</span>
        </Button>
      </div>
      {!!rows.length && (
        <div className="flex flex-col gap-1.5">
          {rows.map((r) => (
            <details key={r.id} className="rounded-lg border border-[#D6CCC2] bg-[#F5EBE0] px-3 py-2">
              <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium text-[#2C221B]">
                <span className="br-mono">
                  Case {r.id} · {(r.ms / 1000).toFixed(1)}s
                </span>
                <Pill tone={r.error ? "outline" : "sandal"}>{r.error ? "Review" : "Passed"}</Pill>
              </summary>
              {r.error && <p className="mt-1 text-[#7F5539]">{r.error}</p>}
              {r.score && (
                <p className="br-mono mt-1 text-[#56483E]">
                  {r.score.exact}/{r.score.count} quotes · {r.score.correct}/{r.score.total} labels
                </p>
              )}
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
