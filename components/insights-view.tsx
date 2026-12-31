"use client";

import * as React from "react";
import {
  Ban,
  CircleCheck,
  FileSearch,
  Quote,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { Review } from "@/lib/rules";
import type { Status } from "@/lib/contracts";
import {
  computeInsightsMetrics,
  formatLineId,
  formalTopicLabels,
  intentLabels,
  phaseLabels,
  supportLabels,
} from "@/lib/ui/present";
import { InsightsCharts } from "./charts/insights-charts";
import { Button } from "./ui/button";
import { Badge, LineBadge, StatusBadge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { PipelineMethodology, ProvenancePanel } from "./ui/explainability";
import { cn } from "@/lib/ui/cn";

type AuditFilter = "all" | "passed" | "blocked";
type ActiveFinding = { status: Status; manual: boolean };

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
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-base">Verification Audit Log</CardTitle>
                <CardDescription>
                  Only requirements found in the original request count toward these totals.
                </CardDescription>
              </div>
            </div>
            {metrics && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="br-mono inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/14 px-3 py-1 text-xs font-medium text-accent">
                  <Quote className="size-3" aria-hidden="true" />
                  {metrics.audit.matched} / {metrics.audit.total} verbatim quotes matched
                </span>
                <span className="br-mono rounded-full border border-white/[0.10] bg-white/[0.05] px-3 py-1 text-xs font-medium text-[#eae7e0]">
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
                        active && "border-accent/50 bg-accent/10",
                        !active && "border-white/[0.08] bg-[#121212] hover:border-white/[0.18]",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={cn(
                            "size-4",
                            tone === "sapphire" && "text-accent",
                            tone === "confirmed" && "text-[#d9d7cf]",
                            tone === "missing" && "text-accent",
                          )}
                          aria-hidden="true"
                        />
                        <span className="br-mono text-xl font-semibold text-white">{count}</span>
                      </span>
                      <span className="text-[11px] font-medium text-[#bbb9b1]">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_220px]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#98968e]"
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
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#bbb9b1]">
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
            <p className="rounded-xl border border-dashed border-white/[0.12] px-4 py-8 text-center text-xs text-[#bbb9b1]">
              Submit a client message in the Workspace to inspect line-by-line deterministic verification outcomes.
            </p>
          ) : filteredRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/[0.12] px-4 py-6 text-center text-xs text-[#bbb9b1]">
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
                      ? "border-accent/50 bg-accent/[0.10]"
                      : blockedReason
                        ? "border-accent/30 bg-accent/[0.06]"
                        : "border-white/[0.08] bg-[#121212]",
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
                      <span className="br-mono text-[11px] text-accent">
                        {formatLineId(item.lineId)} · {match ? "Multiple matches" : "No exact match"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-semibold text-[#faf9f5]">{item.claim}</h4>
                    {origins?.[item.lineId - 1] && (
                      <p className="text-[11px] text-[#98968e]">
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

          {result && result.decisions.length > 0 && (
            <details className="rounded-xl border border-white/[0.08] bg-[#121212] p-3.5 text-xs">
              <summary className="cursor-pointer font-semibold text-accent">
                Your edits ({result.decisions.length})
              </summary>
              <div className="mt-2.5 flex flex-col gap-2">
                {result.decisions.map((d) => {
                  const finding = result.findings.find((f) => f.id === d.findingId);
                  return (
                    <div
                      key={d.findingId}
                      className="rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2"
                    >
                      <p className="font-medium text-[#faf9f5]">{finding?.claim ?? d.findingId}</p>
                      <p className="mt-0.5 text-[#bbb9b1]">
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
      <PipelineMethodology />

    </div>
  );
}
