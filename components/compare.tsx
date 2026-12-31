"use client";

import { useState } from "react";
import { compareScope } from "@/lib/workspace/compare";
import { openVersion, type Draft, type ProjectRow } from "@/lib/workspace/projects";
import { Button } from "./ui/button";

export function Compare({
  rows,
  draft,
  owner,
}: {
  rows: ProjectRow[];
  draft: Draft;
  owner: string;
}) {
  const [result, setResult] = useState<ReturnType<typeof compareScope>>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const latest = rows[0];
  if (!latest) return null;
  const current =
    draft.result && draft.text === draft.source && draft.project?.project_id === latest.project_id;

  return (
    <details className="rounded-xl border border-white/[0.08] bg-[#121212] p-3.5 text-xs">
      <summary className="cursor-pointer font-semibold text-accent">
        Compare Revisions &amp; Detect Scope Drift
      </summary>
      <form
        className="mt-3 flex flex-col gap-3"
        onChange={() => setResult(undefined)}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const load = async (key: string) => {
            const item = rows.find((r) => String(r.revision) === form.get(key));
            return item ? (await openVersion(item, latest, owner)).result : draft.result;
          };
          setPending(true);
          setError("");
          setResult(undefined);
          try {
            const [before, after] = await Promise.all([load("before"), load("after")]);
            if (!before || !after) {
              throw Error("Select two analyzed revisions. Text-only drafts cannot be compared.");
            }
            setResult(compareScope(before, after));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Comparison failed.");
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {["before", "after"].map((name, i) => (
            <label key={name} className="flex flex-col gap-1 text-[#bbb9b1]">
              {i ? "Compare Against" : "Baseline Revision"}
              <select
                name={name}
                disabled={pending}
                defaultValue={i ? (current ? "draft" : latest.revision) : rows.at(-1)?.revision}
                className="br-field-input"
              >
                {i === 1 && current && <option value="draft">Current working draft</option>}
                {rows.map((row) => (
                  <option key={row.revision} value={row.revision}>
                    Version {row.revision}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Button variant="secondary" size="sm" type="submit" disabled={pending} className="self-start">
          {pending ? "Comparing…" : "Compare Revisions"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-[#fda4af]">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="mt-3 flex flex-col gap-2 border-t border-white/[0.08] pt-3">
          {result.message && (
            <div className="flex flex-col gap-1.5">
              <h4 className="font-semibold text-accent">Potential Additional Scope</h4>
              <p className="text-[#bbb9b1]">Verify wording prior to client dispatch.</p>
              <textarea
                aria-label="Scope change message"
                readOnly
                value={result.message}
                onFocus={(e) => e.target.select()}
                className="br-field-input min-h-24"
              />
            </div>
          )}
          {!result.changes.length && (
            <p className="text-[#bbb9b1]">No agreed scope changes detected between revisions.</p>
          )}
          {result.changes.map((c) => (
            <section key={c.label} className="rounded-lg border border-white/[0.07] bg-black/25 p-2.5">
              <strong className="text-[#faf9f5]">{c.label}</strong>
              {c.removed.length > 0 && (
                <p className="mt-1 text-accent">Removed · {c.removed.join(" • ")}</p>
              )}
              {c.added.length > 0 && (
                <p className="mt-1 text-accent">Added · {c.added.join(" • ")}</p>
              )}
            </section>
          ))}
          {result.conflicts.map((s) => (
            <p key={s} className="text-accent">
              New conflict · {s}
            </p>
          ))}
          {result.opened.map((s, i) => (
            <p key={i} className="text-accent">
              New open item · {s}
            </p>
          ))}
          {result.resolved.map((s, i) => (
            <p key={i} className="text-accent">
              Resolved or removed · {s}
            </p>
          ))}
        </div>
      )}
    </details>
  );
}
