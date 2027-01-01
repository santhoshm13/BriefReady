"use client";

import { useState } from "react";
import { ChevronDown, FlaskConical, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { auditEvidence } from "@/lib/ai/audit";
import type { Review } from "@/lib/rules";
import { benchmark } from "@/lib/ai/benchmark";
import { formalTopicLabels, formatLineId } from "@/lib/ui/signals";
import { LiveBenchmark } from "./live-benchmark";
import { Button } from "./ui/button";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
import { SegmentedControl } from "./ui/segmented-control";

export function Audit({
  origins,
  result,
  source,
  inspect,
  selected,
}: {
  origins?: string[];
  result: Review | null;
  source: string;
  inspect: (id: string) => void;
  selected: string;
}) {
  const [filter, setFilter] = useState<"all" | "passed" | "blocked">("all");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");

  const benchmarkBlock = (
    <details className="br-paper rounded-2xl p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#2C221B]">
        <span className="flex items-center gap-2">
          <FlaskConical className="size-4 text-[#7F5539]" aria-hidden="true" />
          Extraction benchmark ({benchmark.cases.filter((c) => c.grade === "Pass").length}/
          {benchmark.cases.length} passed · {benchmark.matched}/{benchmark.total} quotes)
        </span>
        <ChevronDown className="size-4 text-[#6E6158]" aria-hidden="true" />
      </summary>
      <div className="mt-4 flex flex-col gap-4 border-t border-[#D6CCC2] pt-4">
        <LiveBenchmark />
        <div className="flex flex-col gap-2 border-t border-[#D6CCC2] pt-4 text-xs">
          <h4 className="font-semibold text-[#2C221B]">Saved baseline · {benchmark.date}</h4>
          <p className="text-[#56483E]">
            {benchmark.model} · Mean latency {benchmark.mean}. Synthetic test run only.
          </p>
          <ol className="flex flex-col gap-1.5">
            {benchmark.cases.map((c, i) => (
              <li key={c.label} className="rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3 py-2">
                <details>
                  <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium text-[#2C221B]">
                    <span>
                      {i + 1}. {c.label}
                    </span>
                    <Pill tone={c.grade === "Pass" ? "sandal" : "outline"}>{c.grade}</Pill>
                  </summary>
                  <blockquote className="mt-2 rounded bg-[#FAF5EF] p-2 text-[#56483E]">
                    {c.input}
                  </blockquote>
                  {c.findings.map((f, j) => (
                    <p key={j} className="mt-1 flex items-center gap-2 text-[#2C221B]">
                      <LineBadge lineId={f.lineId} />
                      <span className="font-medium">{f.status}</span>
                      <span>{f.claim}</span>
                    </p>
                  ))}
                </details>
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-[#6E6158]">{benchmark.note}</p>
        </div>
      </div>
    </details>
  );

  if (!result) {
    return (
      <div className="flex flex-col gap-4">
        <div className="br-paper rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#2C221B]">
            <ShieldCheck className="size-4 text-[#7F5539]" aria-hidden="true" />
            Verification audit
          </h2>
          <p className="mt-1 text-xs text-[#56483E]">
            Analyze a request to inspect each verbatim citation and see which claims were blocked.
          </p>
        </div>
        {benchmarkBlock}
      </div>
    );
  }

  const audit = auditEvidence(source, result);
  const search = query.trim().toLowerCase();
  const rows = audit.rows.filter(
    ({ item, blockedReason }) =>
      (filter === "all" || (filter === "blocked" ? !!blockedReason : !blockedReason)) &&
      (!topic || topic === item.topic) &&
      [item.claim, item.quote, item.reason, blockedReason].some((v) =>
        v?.toLowerCase().includes(search),
      ),
  );

  return (
    <div className="flex flex-col gap-4">
      <section className="br-paper flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#2C221B]">
              <ShieldCheck className="size-4 text-[#7F5539]" aria-hidden="true" />
              Verification audit log
            </h2>
            <p className="mt-0.5 text-xs text-[#56483E]">
              Counts source-cited claims only. Missing topics and manual answers do not alter totals.
            </p>
          </div>
          <Pill tone="sandal">
            <span className="br-mono">
              {audit.matched}/{audit.total} matched
            </span>
          </Pill>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<"all" | "passed" | "blocked">
            id="sandal-audit-filter"
            ariaLabel="Filter audit claims"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All findings", count: audit.total },
              { value: "passed", label: "Passed checks", count: audit.passed },
              { value: "blocked", label: "Blocked", count: audit.blocked },
            ]}
          />
          <div className="relative min-w-44 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#6E6158]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search audit"
              placeholder="Search claims and quotes…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="br-field pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Audit topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="br-field w-auto text-xs"
          >
            <option value="">All topics</option>
            {Object.entries(formalTopicLabels)
              .filter(([id]) => audit.rows.some((r) => r.item.topic === id))
              .map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
          </select>
          {(filter !== "all" || topic || query) && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setFilter("all");
                setTopic("");
                setQuery("");
              }}
            >
              <RotateCcw aria-hidden="true" />
              <span>Reset filters</span>
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          {!rows.length ? (
            <p className="rounded-xl border border-dashed border-[#B08968] bg-[#EDEDE9] p-4 text-center text-xs text-[#56483E]">
              No findings match these filters.
            </p>
          ) : (
            rows.map(({ item, evidence, match, blockedReason }) => (
              <article
                key={item.id}
                className={
                  blockedReason
                    ? "rounded-xl border border-[#9C6644] border-l-2 bg-[#E3D5CA] p-4 text-xs"
                    : selected === item.id
                      ? "rounded-xl border border-[#7F5539] bg-[#EDE0D4] p-4 text-xs"
                      : "rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4 text-xs"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="neutral">{formalTopicLabels[item.topic]}</Pill>
                    <StatusBadge
                      status={blockedReason ? "blocked" : item.status}
                      label={blockedReason ? "Blocked for Review" : "Passed checks"}
                    />
                  </div>
                  {evidence ? (
                    <button
                      type="button"
                      onClick={() => inspect(item.id)}
                      className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-[#B08968] bg-[#FAF5EF] px-2 py-1 text-[11px] text-[#2C221B]"
                    >
                      <LineBadge lineId={item.lineId} />
                      <span>“{item.quote}”</span>
                    </button>
                  ) : (
                    <span className="br-mono text-[11px] text-[#7F5539]">
                      {formatLineId(item.lineId)} · {match ? "Multiple matches" : "No match"}
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[#2C221B]">{item.claim}</h3>
                {origins?.[item.lineId - 1] && (
                  <p className="mt-0.5 text-[11px] text-[#6E6158]">
                    {origins[item.lineId - 1]} · {formatLineId(item.lineId)}
                  </p>
                )}
                <p className="mt-1 text-[#56483E]">{blockedReason || item.reason}</p>
              </article>
            ))
          )}
        </div>
      </section>
      {benchmarkBlock}
    </div>
  );
}
