"use client";

import * as React from "react";
import {
  Ban,
  ChevronDown,
  CircleCheck,
  FileSearch,
  FlaskConical,
  Quote,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { Review } from "@/lib/rules";
import type { Status } from "@/lib/contracts";
import { benchmark } from "@/lib/ai/benchmark";
import {
  computeInsightsMetrics,
  formatLineId,
  formalTopicLabels,
  intentLabels,
  phaseLabels,
  supportLabels,
} from "@/lib/ui/present";
import { InsightsCharts } from "./charts/insights-charts";
import { LiveBenchmark } from "./live-benchmark";
import { Button } from "./ui/button";
import { Badge, LineBadge, StatusBadge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { PipelineMethodology, ProvenancePanel } from "./ui/explainability";
import { cn } from "@/lib/ui/cn";

type AuditFilter = "all" | "passed" | "blocked";
type ActiveFinding = { status: Status; manual: boolean };

function BenchmarkSection() {
  const [open, setOpen] = React.useState(false);
  const passedCount = benchmark.cases.filter((c) => c.grade === "Pass").length;

  return (
    <Card surface="obsidian">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="br-focus flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left transition-colors hover:bg-white/[0.03]"
      >
        <span className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-blue-400/30 bg-blue-500/16 text-sky-300">
            <FlaskConical className="size-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[#F5F7FA]">
              Extraction Benchmark Suite
            </span>
            <span className="text-xs text-[#A8B3C5]">
              Recorded baseline ({passedCount}/{benchmark.cases.length} cases passed · {benchmark.matched}/{benchmark.total} quotes matched · {benchmark.mean} mean) plus optional live runner.
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[#A8B3C5] transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="flex flex-col gap-5 border-t border-white/[0.08] p-5">
          <LiveBenchmark />

          <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#F5F7FA]">Saved Baseline Snapshot</h4>
                <p className="text-xs text-[#A8B3C5]">
                  Recorded test run · {benchmark.date} · {benchmark.model}. Case 14 verified non-project rejection.
                </p>
              </div>
              <Badge tone="sapphire">Synthetic Reference Data</Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.08] p-3.5 text-center">
                <span className="br-mono block text-xl font-semibold text-white">
                  {passedCount}/{benchmark.cases.length}
                </span>
                <span className="text-[11px] text-[#CBD5E1]">Cases Passed</span>
              </div>
              <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] p-3.5 text-center">
                <span className="br-mono block text-xl font-semibold text-white">
                  {benchmark.matched}/{benchmark.total}
                </span>
                <span className="text-[11px] text-[#CBD5E1]">Quotes Matched</span>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-center">
                <span className="br-mono block text-xl font-semibold text-white">
                  {benchmark.mean}
                </span>
                <span className="text-[11px] text-[#A8B3C5]">Mean Latency</span>
              </div>
            </div>
            <ol className="flex flex-col gap-2">
              {benchmark.cases.map((c, i) => (
                <li key={c.label} className="rounded-xl border border-white/[0.08] bg-[#11151E]">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0]">
                      <span className="min-w-0 truncate">
                        <span className="br-mono mr-2 text-[#748096]">{String(i + 1).padStart(2, "0")}</span>
                        {c.label}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge tone={c.grade === "Pass" ? "confirmed" : "unclear"}>
                          {c.grade}
                        </Badge>
                        <ChevronDown className="size-3.5 text-[#748096] transition-transform group-open:rotate-180" aria-hidden="true" />
                      </span>
                    </summary>
                    <div className="flex flex-col gap-2 border-t border-white/[0.07] px-3.5 py-3 text-xs">
                      <blockquote className="rounded-lg border border-white/[0.07] bg-black/30 p-2.5 text-[#CBD5E1]">
                        {c.input}
                      </blockquote>
                      {c.findings.map((f, j) => (
                        <p key={j} className="flex flex-wrap items-center gap-2 text-[#CBD5E1]">
                          <LineBadge
                            lineId={f.lineId}
                            tone={
                              f.status === "confirmed" ||
                              f.status === "unclear" ||
                              f.status === "excluded" ||
                              f.status === "missing"
                                ? f.status
                                : "neutral"
                            }
                          />
                          <span className="text-[11px] font-semibold uppercase text-[#A8B3C5]">
                            {f.status}
                          </span>
                          <span>{f.claim}</span>
                        </p>
                      ))}
                      <p className="br-mono text-[11px] text-[#748096]">
                        {c.findings.length} finding{c.findings.length === 1 ? "" : "s"} · {c.ms} ms
                      </p>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
            <p className="text-[11px] leading-relaxed text-[#748096]">{benchmark.note}</p>
          </div>
        </div>
      )}
    </Card>
  );
}

export function InsightsView({
  result,
  source,
  activeRows,
  origins,
  selectedId,
  onInspect,
}: {
  result: Review | null;
  source: string;
  activeRows: ActiveFinding[];
  origins?: string[];
  selectedId: string;
  onInspect: (id: string) => void;
}) {
  const [filter, setFilter] = React.useState<AuditFilter>("all");
  const [query, setQuery] = React.useState("");
  const [topicFilter, setTopicFilter] = React.useState("");

  const metrics = result ? computeInsightsMetrics(source, result, activeRows) : null;
  const search = query.trim().toLowerCase();

  const filteredRows = metrics
    ? metrics.audit.rows.filter(({ item, blockedReason }) => {
        if (filter === "passed" && blockedReason) return false;
        if (filter === "blocked" && !blockedReason) return false;
        if (topicFilter && item.topic !== topicFilter) return false;
        if (!search) return true;
        return [item.claim, item.quote, item.reason, blockedReason].some((v) =>
          v?.toLowerCase().includes(search),
        );
      })
    : [];

  return (
    <div className="flex flex-col gap-5" data-slot="insights-view">
      {/* 4 Recharts Data Visualizations */}
      <InsightsCharts
        hasData={!!result && !!metrics}
        referencedTopics={metrics?.referencedTopics ?? 0}
        resolvedTopics={metrics?.resolvedTopics ?? 0}
        readyToQuote={!!result?.readiness.readyToQuote}
        partial={!!result?.partial}
        blockerCount={result?.readiness.blockers.length ?? 0}
        distribution={metrics?.distribution ?? []}
        dimensions={metrics?.dimensions ?? []}
        guardrails={metrics?.guardrails ?? []}
      />

      {/* Verification Audit Log */}
      <Card surface="obsidian">
        <CardHeader className="gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-[#7DD3FC]">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-base">Verification Audit Log</CardTitle>
                <CardDescription>
                  Counts source-cited claims only. Generated gaps and user-supplied overrides do not alter verification totals.
                </CardDescription>
              </div>
            </div>
            {metrics && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="br-mono inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/14 px-3 py-1 text-xs font-medium text-[#7DD3FC]">
                  <Quote className="size-3" aria-hidden="true" />
                  {metrics.audit.matched} / {metrics.audit.total} verbatim quotes matched
                </span>
                <span className="br-mono rounded-full border border-white/[0.10] bg-white/[0.05] px-3 py-1 text-xs font-medium text-[#E2E8F0]">
                  {metrics.passRate}% passed
                </span>
              </div>
            )}
          </div>

          {metrics && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    ["all", "All Source Claims", metrics.audit.total, FileSearch, "sapphire"],
                    ["passed", "Passed Checks", metrics.audit.passed, CircleCheck, "confirmed"],
                    ["blocked", "Blocked / Downgraded", metrics.audit.blocked, Ban, "missing"],
                  ] as const
                ).map(([id, label, count, Icon, tone]) => {
                  const active = filter === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(id)}
                      className={cn(
                        "br-focus flex flex-col gap-1 rounded-xl border p-3 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]",
                        active && tone === "sapphire" && "border-blue-400/50 bg-blue-500/18",
                        active && tone === "confirmed" && "border-sky-400/50 bg-sky-500/18",
                        active && tone === "missing" && "border-rose-400/50 bg-rose-500/18",
                        !active && "border-white/[0.08] bg-[#11151E] hover:border-white/[0.18]",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={cn(
                            "size-4",
                            tone === "sapphire" && "text-blue-300",
                            tone === "confirmed" && "text-[#38BDF8]",
                            tone === "missing" && "text-[#F43F5E]",
                          )}
                          aria-hidden="true"
                        />
                        <span className="br-mono text-xl font-semibold text-white">{count}</span>
                      </span>
                      <span className="text-[11px] font-medium text-[#A8B3C5]">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_220px]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#748096]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search audit"
                    placeholder="Search claims, quotations, or rule rationale…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="br-field-input pl-9"
                  />
                </div>
                <select
                  aria-label="Audit topic"
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="br-field-input"
                >
                  <option value="">All dimensions</option>
                  {Object.entries(formalTopicLabels)
                    .filter(([id]) => metrics.audit.rows.some((r) => r.item.topic === id))
                    .map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A8B3C5]">
                <span role="status">
                  Showing {filteredRows.length} of {metrics.audit.total} source claims
                </span>
                {(filter !== "all" || topicFilter || query) && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setFilter("all");
                      setTopicFilter("");
                      setQuery("");
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                    <span>Reset Filters</span>
                  </Button>
                )}
              </div>
            </>
          )}
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-4">
          {!result || !metrics ? (
            <p className="rounded-xl border border-dashed border-white/[0.12] px-4 py-8 text-center text-xs text-[#A8B3C5]">
              Submit a client message in the Workspace to inspect line-by-line deterministic verification outcomes.
            </p>
          ) : filteredRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/[0.12] px-4 py-6 text-center text-xs text-[#A8B3C5]">
              No source claims match the selected audit filters.
            </p>
          ) : (
            filteredRows.map(({ item, evidence, match, blockedReason }) => {
              const decision = result.decisions.find((d) => d.findingId === item.id);
              const heldInConflict = result.conflicts.some((c) => c.relatedIds.includes(item.id));
              const isSelected = selectedId === item.id;
              return (
                <article
                  key={item.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border p-4 transition-colors",
                    isSelected
                      ? "border-blue-400/50 bg-blue-500/[0.10]"
                      : blockedReason
                        ? "border-rose-400/30 bg-rose-500/[0.06]"
                        : "border-white/[0.08] bg-[#11151E]",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral">{formalTopicLabels[item.topic]}</Badge>
                      <StatusBadge
                        status={blockedReason ? "blocked" : item.status}
                        label={blockedReason ? "Blocked for Review" : "Passed Verification"}
                      />
                      {item.phase && (
                        <Badge tone="excluded">{phaseLabels[item.phase]}</Badge>
                      )}
                      {item.intent && (
                        <Badge tone="indigo">{intentLabels[item.intent]}</Badge>
                      )}
                      {heldInConflict && <Badge tone="unclear">Conflict Linked</Badge>}
                      {decision && (
                        <Badge tone="sapphire">
                          {decision.action === "dismiss" ? "Dismissed by User" : "Edited by User"}
                        </Badge>
                      )}
                    </div>
                    {evidence ? (
                      <Button
                        variant="secondary"
                        size="xs"
                        aria-pressed={isSelected}
                        onClick={() => onInspect(item.id)}
                      >
                        <LineBadge lineId={item.lineId} tone={blockedReason ? "blocked" : item.status} />
                        <span>Highlight in Source</span>
                      </Button>
                    ) : (
                      <span className="br-mono text-[11px] text-[#FDA4AF]">
                        {formatLineId(item.lineId)} · {match ? "Multiple matches" : "No exact match"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-semibold text-[#F5F7FA]">{item.claim}</h4>
                    {origins?.[item.lineId - 1] && (
                      <p className="text-[11px] text-[#748096]">
                        Origin: {origins[item.lineId - 1]} · {formatLineId(item.lineId)}
                      </p>
                    )}
                  </div>

                  <ProvenancePanel
                    lineId={item.lineId}
                    quote={item.quote}
                    blockedReason={blockedReason}
                    status={item.status}
                    reason={item.reason}
                    support={item.support ? supportLabels[item.support] : undefined}
                  />
                </article>
              );
            })
          )}

          {/* Optional source insights & user decision log */}
          {result?.insights && (
            <details className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-xs">
              <summary className="cursor-pointer font-semibold text-sky-200">
                Source Context &amp; API Telemetry · {result.insights.estimate}
              </summary>
              <div className="mt-2.5 flex flex-col gap-1 text-[#A8B3C5]">
                <p>Domains: {result.insights.domains.join(" · ") || "Not identified"}</p>
                <p>Engagement types: {result.insights.engagements.join(" · ") || "General"}</p>
                {result.telemetry && (
                  <p className="br-mono text-[11px]">
                    {result.telemetry.attempts} API attempt{result.telemetry.attempts === 1 ? "" : "s"}
                    {result.telemetry.usage.map((u, i) => (
                      <span key={i}>
                        {" · "}
                        {u.model}
                        {u.total !== undefined ? ` · ${u.total} tokens` : ""}
                        {u.costUsd !== undefined ? ` · est. $${u.costUsd.toFixed(5)}` : ""}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </details>
          )}

          {result && result.decisions.length > 0 && (
            <details className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-xs">
              <summary className="cursor-pointer font-semibold text-sky-200">
                Recorded Human Overrides ({result.decisions.length})
              </summary>
              <div className="mt-2.5 flex flex-col gap-2">
                {result.decisions.map((d) => {
                  const finding = result.findings.find((f) => f.id === d.findingId);
                  return (
                    <div
                      key={d.findingId}
                      className="rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2"
                    >
                      <p className="font-medium text-[#F5F7FA]">{finding?.claim ?? d.findingId}</p>
                      <p className="mt-0.5 text-[#A8B3C5]">
                        {d.action === "dismiss" ? "Marked not applicable" : d.answer}
                      </p>
                    </div>
                  );
                })}
              </div>
            </details>
          )}
        </CardContent>
      </Card>

      {/* Four-Stage Pipeline Methodology Accordion */}
      <PipelineMethodology defaultOpen />

      {/* Live & Baseline Benchmark */}
      <BenchmarkSection />
    </div>
  );
}
