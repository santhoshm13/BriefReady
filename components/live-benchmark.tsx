"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Play, Square } from "lucide-react";
import scenarios from "@/tests/fixtures/cases.json";
import { measure } from "@/lib/ai/metrics";
import type { Finding } from "@/lib/contracts";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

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
            row.error = "Non-project greeting was accepted.";
          } else {
            row.findings = data.findings.filter((f: Finding) => f.status !== "missing");
            row.score = measure(id, input, data.findings);
            if (data.partial || data.blockedClaims?.length) {
              row.error = "Partial evidence detected. Inspect blocked claims.";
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

  const totals = rows.reduce(
    (s, r) => ({
      correct: s.correct + (r.score?.correct ?? 0),
      total: s.total + (r.score?.total ?? 0),
      missed: s.missed + (r.score?.missed ?? 0),
      falseCount: s.falseCount + (r.score?.falseClaims.length ?? 0),
    }),
    { correct: 0, total: 0, missed: 0, falseCount: 0 },
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#F5F7FA]">Live Synthetic Benchmark</h4>
          <p className="text-xs text-[#A8B3C5]">
            Dispatches 15 synthetic test cases to Gemini using server quota. Active working drafts remain untouched.
          </p>
        </div>
        <Button
          variant={busy ? "destructiveSolid" : "sapphire"}
          size="sm"
          onClick={() => (busy ? run.current?.abort() : start())}
        >
          {busy ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span>{busy ? "Stop Benchmark" : "Run Live Benchmark"}</span>
        </Button>
      </div>
      {!!rows.length && (
        <div className="flex flex-col gap-2 text-xs">
          <p role="status" className="br-mono text-[#CBD5E1]">
            {rows.length}/15 executed · {busy ? "Running" : rows.length === 15 ? "Complete" : "Halted"} ·{" "}
            {rows.filter((r) => r.error).length} issue(s) · Labels {totals.correct}/{totals.total} · Missed{" "}
            {totals.missed} · False confirmations {totals.falseCount}
          </p>
          {rows.map((r) => {
            const reviewNeeded =
              r.error ||
              r.score?.errors.length ||
              r.score?.falseClaims.length ||
              r.score?.exact !== r.score?.count;
            return (
              <details
                key={r.id}
                className="group rounded-xl border border-white/[0.08] bg-[#11151E] px-3.5 py-2.5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-[#E2E8F0]">
                  <span className="br-mono">
                    Case {String(r.id).padStart(2, "0")} · {(r.ms / 1000).toFixed(1)}s
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={reviewNeeded ? "unclear" : "confirmed"}>
                      {reviewNeeded ? "Review" : "Passed"}
                    </Badge>
                    <ChevronDown className="size-3.5 text-[#748096] transition-transform group-open:rotate-180" aria-hidden="true" />
                  </span>
                </summary>
                <div className="mt-2.5 flex flex-col gap-1.5 border-t border-white/[0.07] pt-2.5 text-[#CBD5E1]">
                  <blockquote className="rounded-lg bg-black/30 p-2">
                    {scenarios[r.id - 1].input}
                  </blockquote>
                  <p className="text-[#A8B3C5]">Expected · {scenarios[r.id - 1].expect}</p>
                  {r.error && <p className="text-[#FDA4AF]">{r.error}</p>}
                  {r.score && (
                    <p className="br-mono text-[11px]">
                      {r.score.exact}/{r.score.count} exact quotes · {r.score.correct}/{r.score.total} labels
                    </p>
                  )}
                  {r.score?.errors.map((e) => (
                    <p key={e} className="text-[#FCD34D]">
                      {e}
                    </p>
                  ))}
                  {r.score?.falseClaims.map((c, i) => (
                    <p key={i} className="text-[#FDA4AF]">
                      Unexpected confirmation · {c}
                    </p>
                  ))}
                  {r.findings?.map((f) => (
                    <p key={f.id}>
                      {f.status} · {f.claim} · “{f.quote}”
                    </p>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}
