"use client";

import * as React from "react";
import {
  CircleCheck,
  CircleMinus,
  FileText,
  Lock,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { Decision, Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import type { reviewRows } from "@/lib/workspace/review";
import { display, formatBrief } from "@/lib/outputs";
import { formalTopicLabels, orderedTopics } from "@/lib/ui/present";
import { Button } from "./ui/button";
import { Badge, StatusBadge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { SegmentedControl } from "./ui/segmented-control";
import { CopyButton } from "./ui/copy-button";
import { DownloadBrief } from "./download";
import { cn } from "@/lib/ui/cn";

type ActiveFinding = ReturnType<typeof reviewRows>[number];

export function BriefView({
  result,
  activeRows,
  projectTitle,
  plain,
  onPlainChange,
  onOpenEditor,
  onAddRequirement,
  onChangeDecision,
}: {
  result: Review | null;
  activeRows: ActiveFinding[];
  projectTitle: string;
  plain: boolean;
  onPlainChange: (plain: boolean) => void;
  onOpenEditor: (id: string) => void;
  onAddRequirement: (suggestion?: string) => void;
  onChangeDecision: (id: string, decision?: Decision) => void;
}) {
  if (!result) {
    return (
      <Card surface="obsidian" className="p-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 text-accent">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold text-[#faf9f5]">
            Project Brief &amp; Deliverables Checklist
          </h2>
          <p className="text-sm leading-relaxed text-[#bbb9b1]">
            Analyze a client message in the Workspace to generate an editable “To be confirmed” brief, verified deliverables checklist, and out-of-scope registry.
          </p>
        </div>
      </Card>
    );
  }

  const briefText = formatBrief(result, plain ? "plain" : "markdown");
  const excludedRows = activeRows.filter((f) => f.status === "excluded");
  const dismissedDecisions = result.decisions.filter((d) => d.action === "dismiss");
  const editCount = result.decisions.length;

  return (
    <div className="flex flex-col gap-5" data-slot="brief-view">
      {/* Color-accented document header */}
      <Card surface="sapphire" className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">Draft</Badge>
              {editCount > 0 ? (
                <Badge tone="unclear">
                  <Lock aria-hidden="true" />
                  <span>
                    {editCount} manual edits
                  </span>
                </Badge>
              ) : (
                <Badge tone="sapphire">From your review</Badge>
              )}
            </div>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
              {projectTitle || "Project Scope Brief"}
            </h2>
            <p className="text-xs leading-relaxed text-[#d9d7cf]">
              Review the details and confirm any open questions before sharing this brief.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              id="brief-format"
              ariaLabel="Brief export format"
              size="sm"
              value={plain ? "plain" : "markdown"}
              onChange={(v) => onPlainChange(v === "plain")}
              options={[
                { value: "plain", label: "Plain Text" },
                { value: "markdown", label: "Markdown" },
              ]}
            />
            <CopyButton text={briefText} label="Copy Brief & Checklist" size="sm" />
            <DownloadBrief review={result} title={projectTitle} />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Editable TBC Brief by Dimension */}
        <Card surface="obsidian" className="lg:col-span-7">
          <CardHeader className="border-b border-white/[0.08] pb-4">
            <CardTitle>Structured Scope Brief</CardTitle>
            <CardDescription>
              Grouped across all seven core scope dimensions. Items awaiting client confirmation remain clearly tagged “To be confirmed”.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-4">
            {orderedTopics.map((topic: Topic) => {
              const dim = result.dimensions.find((d) => d.topic === topic);
              const rows = activeRows.filter((f) => f.topic === topic && f.status !== "excluded");
              if (!rows.length && !dim?.dismissed) return null;
              return (
                <section
                  key={topic}
                  className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#121212] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-accent">
                      {formalTopicLabels[topic]}
                    </h3>
                    {dim?.dismissed ? (
                      <Badge tone="neutral">Not Applicable</Badge>
                    ) : dim?.resolved ? (
                      <StatusBadge status="confirmed" label="Settled" />
                    ) : (
                      <StatusBadge status="unclear" label="To Be Confirmed" />
                    )}
                  </div>
                  {rows.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onOpenEditor(f.id)}
                      className="br-focus group flex w-full items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2.5 text-left transition-colors hover:border-accent/35 hover:bg-accent/[0.08]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug text-[#faf9f5]">{f.claim}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {(f.status === "unclear" || f.status === "missing") && (
                            <span className="text-[11px] font-medium text-accent">
                              To be confirmed
                            </span>
                          )}
                          {f.manual && (
                            <span className="text-[11px] font-medium text-accent">
                              Confirmed by you
                            </span>
                          )}
                        </div>
                      </div>
                      <Pencil
                        className="mt-0.5 size-3.5 shrink-0 text-[#98968e] transition-colors group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  {dim?.dismissed &&
                    dismissedDecisions
                      .filter((d) => result.findings.find((f) => f.id === d.findingId)?.topic === topic)
                      .map((d) => (
                        <div
                          key={d.findingId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-xs text-[#bbb9b1]"
                        >
                          <span>Marked “Doesn&apos;t apply to this job”.</span>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => onChangeDecision(d.findingId)}
                          >
                            Restore
                          </Button>
                        </div>
                      ))}
                </section>
              );
            })}
          </CardContent>
        </Card>

        {/* Right rail: Checklist + Out of Scope Registry + Preview */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Confirmed Deliverables Checklist */}
          <Card surface="obsidian">
            <CardHeader className="flex-row items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex flex-col gap-1">
                <CardTitle>Deliverables Checklist</CardTitle>
                <CardDescription>
                  Includes only verified or user-confirmed actionable items.
                </CardDescription>
              </div>
              <Button variant="sapphire" size="xs" onClick={() => onAddRequirement()}>
                <Plus aria-hidden="true" />
                <span>Add Item</span>
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 pt-4">
              {result.checklist.length ? (
                result.checklist.map((c) => {
                  const fact = result.dimensions
                    .filter((d) => ["deliverables", "features", "roles"].includes(d.topic))
                    .flatMap((d) => d.agreed)
                    .find((f) => display(f) === c);
                  return (
                    <div
                      key={c}
                      className="flex items-start gap-2.5 rounded-xl border border-accent/25 bg-accent/[0.08] px-3 py-2.5 text-sm text-[#eae7e0]"
                    >
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-[#d9d7cf]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 break-words leading-snug">{c}</span>
                      {fact && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            aria-label={`Edit task ${c}`}
                            onClick={() => onOpenEditor(fact.id)}
                            className="br-focus rounded-md p-1.5 text-[#bbb9b1] hover:bg-white/[0.08] hover:text-white"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove task ${c}`}
                            onClick={() =>
                              onChangeDecision(
                                fact.id,
                                fact.id.startsWith("manual:")
                                  ? undefined
                                  : { findingId: fact.id, action: "dismiss" },
                              )
                            }
                            className="br-focus rounded-md p-1.5 text-[#bbb9b1] hover:bg-rose-500/20 hover:text-rose-200"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-white/[0.12] px-3.5 py-4 text-xs text-[#bbb9b1]">
                  <ShieldAlert className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>No confirmed deliverables are currently eligible for the checklist.</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Excluded or postponed */}
          <Card surface="excluded">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[#d9d7cf]">
                <CircleMinus className="size-4 text-[#d9d7cf]" aria-hidden="true" />
                Excluded or postponed
              </CardTitle>
              <CardDescription className="text-[#d9d7cf]/80">
                Keep these items out of the current quote.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {excludedRows.length ? (
                excludedRows.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "rounded-xl border border-white/25 bg-black/25 px-3 py-2.5 text-xs leading-relaxed text-[#eae7e0]",
                    )}
                  >
                    {item.claim}
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#d9d7cf]">
                  No explicit exclusions or deferred requirements recorded.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Formatted Copy Preview */}
          <Card surface="obsidian">
            <CardHeader className="pb-2">
              <CardTitle>Brief preview ({plain ? "Plain Text" : "Markdown"})</CardTitle>
              <CardDescription>
                Check the wording before sharing. Nothing is sent automatically.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="br-mono max-h-72 overflow-auto rounded-xl border border-white/[0.08] bg-[#080808] p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#d9d7cf]">
                {briefText}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
