"use client";

import * as React from "react";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import { compareScope } from "@/lib/workspace/compare";
import { openVersion, type Draft, type ProjectRow } from "@/lib/workspace/projects";
import { diffWords, formalTopicLabels, orderedTopics } from "@/lib/ui/signals";
import { Button } from "./ui/button";
import { Pill } from "./ui/badge";
import { SegmentedControl } from "./ui/segmented-control";
import { cn } from "@/lib/ui/cn";

type CompareTab = "summary" | "areas" | "diff";

export function ComparisonStudio({
  rows,
  draft,
  owner,
  initialBefore,
  initialAfter,
}: {
  rows: ProjectRow[];
  draft: Draft;
  owner: string;
  initialBefore?: string;
  initialAfter?: string;
}) {
  const latest = rows[0];
  const hasCurrentDraft =
    !!draft.result &&
    draft.text === draft.source &&
    draft.project?.project_id === latest?.project_id;

  const [beforeKey, setBeforeKey] = React.useState(
    initialBefore ?? String(rows.length > 1 ? rows[1].revision : rows[0]?.revision ?? ""),
  );
  const [afterKey, setAfterKey] = React.useState(
    initialAfter ?? (hasCurrentDraft ? "draft" : String(latest?.revision ?? "")),
  );
  const [tab, setTab] = React.useState<CompareTab>("summary");
  const [changesOnly, setChangesOnly] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [pair, setPair] = React.useState<{
    before: Draft;
    after: Draft;
    scope: ReturnType<typeof compareScope>;
  } | null>(null);

  if (!latest) return null;

  async function runCompare(bKey = beforeKey, aKey = afterKey) {
    setPending(true);
    setError("");
    try {
      const load = async (key: string): Promise<Draft> => {
        if (key === "draft") return draft;
        const item = rows.find((r) => String(r.revision) === key);
        if (!item) throw Error("Selected version is unavailable.");
        return openVersion(item, latest, owner);
      };
      const [bDraft, aDraft] = await Promise.all([load(bKey), load(aKey)]);
      if (!bDraft.result || !aDraft.result) {
        throw Error("Choose two analyzed versions. A text-only draft has no scope to compare.");
      }
      setPair({
        before: bDraft,
        after: aDraft,
        scope: compareScope(bDraft.result, aDraft.result),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Comparison failed.");
    } finally {
      setPending(false);
    }
  }

  function swap() {
    const nextB = afterKey;
    const nextA = beforeKey;
    setBeforeKey(nextB);
    setAfterKey(nextA);
    if (pair) void runCompare(nextB, nextA);
  }

  const labelFor = (k: string) => (k === "draft" ? "Current draft" : `v${k}`);
  const movedToExcluded = pair
    ? pair.scope.changes.flatMap((c) => c.added.filter((a) => a.startsWith("Excluded · "))).length
    : 0;
  const newlyConfirmed = pair
    ? pair.scope.changes.flatMap((c) => c.added.filter((a) => !a.startsWith("Excluded · "))).length
    : 0;

  return (
    <section
      aria-label="Version comparison studio"
      className="br-paper flex flex-col gap-4 rounded-2xl p-5"
    >
      {/* Top Picker Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 items-end gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#503e36]">
            Version A (Baseline)
            <select
              value={beforeKey}
              disabled={pending}
              onChange={(e) => {
                setBeforeKey(e.target.value);
                setPair(null);
              }}
              className="br-field text-xs"
            >
              {hasCurrentDraft && <option value="draft">Current working draft</option>}
              {rows.map((r) => (
                <option key={r.revision} value={String(r.revision)}>
                  v{r.revision} — {r.title}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Swap Version A and Version B"
            disabled={pending}
            onClick={swap}
          >
            <ArrowLeftRight aria-hidden="true" />
          </Button>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#503e36]">
            Version B (Compare With)
            <select
              value={afterKey}
              disabled={pending}
              onChange={(e) => {
                setAfterKey(e.target.value);
                setPair(null);
              }}
              className="br-field text-xs"
            >
              {hasCurrentDraft && <option value="draft">Current working draft</option>}
              {rows.map((r) => (
                <option key={r.revision} value={String(r.revision)}>
                  v{r.revision} — {r.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button variant="primary" size="md" disabled={pending} onClick={() => void runCompare()}>
          {pending ? "Comparing…" : "Compare versions"}
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-[#8d4a24] bg-[#f3e9e2] px-3.5 py-2.5 text-xs text-[#291913]">
          {error}
        </p>
      )}

      {pair && pair.before.result && pair.after.result && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4d8d0] pt-3">
            <SegmentedControl<CompareTab>
              id="compare-studio-tab"
              ariaLabel="Comparison view"
              size="sm"
              value={tab}
              onChange={setTab}
              options={[
                { value: "summary", label: "Summary Changes" },
                { value: "areas", label: "By Project Area" },
                { value: "diff", label: "Message Text Diff" },
              ]}
            />
            {tab === "areas" && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#503e36]">
                <input
                  type="checkbox"
                  checked={changesOnly}
                  onChange={(e) => setChangesOnly(e.target.checked)}
                  className="size-4 accent-[#63371f]"
                />
                <span>Show Changes Only</span>
              </label>
            )}
          </div>

          {/* Tab 1: Plain-English Summary Changes */}
          {tab === "summary" && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  ["Newly Confirmed", newlyConfirmed],
                  ["Resolved Questions", pair.scope.resolved.length],
                  ["Out of Scope / Later", movedToExcluded],
                  ["New Risks / Clashes", pair.scope.conflicts.length],
                  [
                    "Readiness Movement",
                    `${pair.before.result.readiness.resolved}/7 → ${pair.after.result.readiness.resolved}/7`,
                  ],
                ].map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-[#e4d8d0] bg-[#f8efe7] p-3"
                  >
                    <p className="text-[11px] font-medium text-[#503e36]">{label}</p>
                    <p className="br-mono mt-1 text-lg font-semibold text-[#291913]">{val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-[#63371f] bg-[#f8efe7] p-4 text-xs">
                  <h3 className="font-semibold text-[#291913]">What Got Clearer</h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-[#503e36]">
                    {pair.scope.resolved.length ? (
                      pair.scope.resolved.map((q) => <li key={q}>• {q}</li>)
                    ) : (
                      <li>No previously open questions were resolved.</li>
                    )}
                  </ul>
                </div>
                <div className="rounded-xl border border-[#c29b80] bg-[#ffffff] p-4 text-xs">
                  <h3 className="font-semibold text-[#291913]">What Was Added / Removed</h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-[#503e36]">
                    {pair.scope.changes.length ? (
                      pair.scope.changes.map((c) => (
                        <li key={c.label}>
                          <strong className="text-[#291913]">{c.label}:</strong>{" "}
                          {c.added.length ? `Added ${c.added.join("; ")}` : ""}
                          {c.added.length && c.removed.length ? " · " : ""}
                          {c.removed.length ? `Removed ${c.removed.join("; ")}` : ""}
                        </li>
                      ))
                    ) : (
                      <li>No agreed scope entries changed between {labelFor(beforeKey)} and {labelFor(afterKey)}.</li>
                    )}
                  </ul>
                </div>
                <div className="rounded-xl border border-dotted border-[#8d4a24] bg-[#ffefd3] p-4 text-xs">
                  <h3 className="font-semibold text-[#291913]">What Still Needs Sign-Off</h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-[#503e36]">
                    {pair.scope.conflicts.map((s) => (
                      <li key={s}>• Conflict: {s}</li>
                    ))}
                    {pair.scope.opened.map((s) => (
                      <li key={s}>• Open: {s}</li>
                    ))}
                    {!pair.scope.conflicts.length && !pair.scope.opened.length && (
                      <li>No new open items or clashes introduced.</li>
                    )}
                  </ul>
                </div>
              </div>

              {pair.scope.message && (
                <div className="rounded-xl border border-[#8d4a24] bg-[#f3e9e2] p-4 text-xs">
                  <p className="font-semibold text-[#291913]">Draft scope-change follow-up</p>
                  <p className="mt-1 text-[#503e36]">Verify wording before sending manually.</p>
                  <textarea
                    aria-label="Scope change message"
                    readOnly
                    value={pair.scope.message}
                    onFocus={(e) => e.target.select()}
                    className="br-field mt-2 min-h-20 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {/* Tab 2: By Project Area (7 Aligned Dimensions) */}
          {tab === "areas" && (
            <div className="flex flex-col gap-2.5">
              {orderedTopics.map((topic) => {
                const dimA = pair.before.result!.dimensions.find((d) => d.topic === topic);
                const dimB = pair.after.result!.dimensions.find((d) => d.topic === topic);
                const changed =
                  dimA?.status !== dimB?.status ||
                  JSON.stringify(dimA?.agreed.map((f) => f.text)) !==
                    JSON.stringify(dimB?.agreed.map((f) => f.text)) ||
                  JSON.stringify(dimA?.excluded.map((f) => f.text)) !==
                    JSON.stringify(dimB?.excluded.map((f) => f.text));
                if (changesOnly && !changed) return null;
                return (
                  <div
                    key={topic}
                    className={cn(
                      "rounded-xl border p-4 text-xs",
                      changed ? "border-[#63371f] bg-[#f8efe7]" : "border-[#e4d8d0] bg-[#ffffff]",
                    )}
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-sm text-[#291913]">
                        {formalTopicLabels[topic]}
                      </strong>
                      <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#503e36]">
                        <Pill tone="neutral">{dimA?.status ?? "missing"}</Pill>
                        <ArrowRight className="size-3 text-[#63371f]" aria-hidden="true" />
                        <Pill tone={changed ? "chestnut" : "sandal"}>{dimB?.status ?? "missing"}</Pill>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#e4d8d0] bg-[#fcfaf8] p-3">
                        <p className="br-mono mb-1 text-[11px] font-semibold text-[#695951]">
                          {labelFor(beforeKey)}
                        </p>
                        {dimA?.agreed.length ? (
                          dimA.agreed.map((f) => <p key={f.id}>• {f.text}</p>)
                        ) : (
                          <p className="text-[#695951]">No confirmed statement</p>
                        )}
                      </div>
                      <div className="rounded-lg border border-[#e4d8d0] bg-[#ffffff] p-3">
                        <p className="br-mono mb-1 text-[11px] font-semibold text-[#63371f]">
                          {labelFor(afterKey)}
                        </p>
                        {dimB?.agreed.length ? (
                          dimB.agreed.map((f) => <p key={f.id}>• {f.text}</p>)
                        ) : (
                          <p className="text-[#695951]">No confirmed statement</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Word-Level Message Text Diff (Warm Sandal Palette Only) */}
          {tab === "diff" && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#503e36]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="rounded bg-[#ffefd3] px-2 py-0.5 text-[#291913] underline decoration-[#63371f] decoration-2 underline-offset-2">
                    Added phrasing
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="rounded bg-[#e8edff] px-2 py-0.5 text-[#291913] line-through">
                    Removed phrasing
                  </span>
                </span>
              </div>
              <div className="br-mono max-h-96 overflow-auto rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-4 text-xs leading-loose whitespace-pre-wrap text-[#291913]">
                {diffWords(pair.before.source, pair.after.source).map((seg, i) =>
                  seg.kind === "same" ? (
                    <React.Fragment key={i}>{seg.text}</React.Fragment>
                  ) : seg.kind === "add" ? (
                    <span
                      key={i}
                      className="rounded bg-[#ffefd3] px-0.5 underline decoration-[#63371f] decoration-2 underline-offset-2"
                    >
                      {seg.text}
                    </span>
                  ) : (
                    <span
                      key={i}
                      className="rounded bg-[#e8edff] px-0.5 line-through"
                    >
                      {seg.text}
                    </span>
                  ),
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
