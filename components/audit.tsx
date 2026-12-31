import { useState } from "react";
import {
  ShieldCheck,
  FileSearch,
  Ban,
  CircleCheck,
  Quote,
  ChevronDown,
  FlaskConical,
} from "lucide-react";
import { auditEvidence } from "@/lib/ai/audit";
import type { Review } from "@/lib/rules";
import { labels } from "@/lib/rules/questions";
import { benchmark } from "@/lib/ai/benchmark";

const filterLabels = ["All findings", "Passed checks", "Blocked"] as const;

function Benchmark() {
  return (
    <details className="benchmark">
      <summary>
        <FlaskConical /> Extraction benchmark <ChevronDown />
      </summary>
      <p className="hint">
        Recorded test run · {benchmark.date} · {benchmark.model}
      </p>
      <p className="hint">
        One live call per synthetic request. Quotes were checked on their cited lines. Grades reflect
        manual review of the extraction, separate from this draft.
      </p>
      <div className="benchScore">
        <span>
          <strong>
            {benchmark.cases.filter((c) => c.grade === "Pass").length}/{benchmark.cases.length}
          </strong>{" "}
          cases passed
        </span>
        <span>
          <strong>
            {benchmark.matched}/{benchmark.total}
          </strong>{" "}
          quotes matched
        </span>
        <span>
          <strong>{benchmark.mean}</strong> average
        </span>
      </div>
      <ol>
        {benchmark.cases.map((c, i) => (
          <li key={c.label}>
            <details>
              <summary>
                <span>
                  {i + 1}. {c.label}
                </span>
                <strong className={c.grade === "Pass" ? "good" : "attention"}>{c.grade}</strong>
                <ChevronDown />
              </summary>
              <blockquote>{c.input}</blockquote>
              {c.findings.map((f, j) => (
                <p key={j}>
                  <strong>
                    L{f.lineId} · {f.status}
                  </strong>{" "}
                  {f.claim}
                </p>
              ))}
              <p className="hint">
                {c.findings.length} findings · {c.ms} ms
              </p>
            </details>
          </li>
        ))}
      </ol>
      <p className="hint">{benchmark.note}</p>
    </details>
  );
}

export function Audit({
  result,
  source,
  inspect,
  selected,
}: {
  result: Review | null;
  source: string;
  inspect: (id: string) => void;
  selected: string;
}) {
  const [filter, setFilter] = useState(0);
  if (!result)
    return (
      <div className="audit">
        <h2>
          <ShieldCheck />
          Verification audit
        </h2>
        <p className="hint">
          Analyze a request to inspect each quotation and see which claims were blocked. You can also
          explore the recorded test run below.
        </p>
        <Benchmark />
      </div>
    );
  const audit = auditEvidence(source, result);
  const counts = [audit.total, audit.passed, audit.blocked];
  const rows = audit.rows.filter(
    (row) => filter === 0 || (filter === 2 ? !!row.blockedReason : !row.blockedReason),
  );
  return (
    <div className="audit">
      <h2>
        <ShieldCheck />
        Verification audit
      </h2>
      <p className="hint">
        Only source claims are counted. Missing topics and your answers don’t change these totals.
      </p>
      <div className="auditFilters">
        {filterLabels.map((label, i) => {
          const Icon = [FileSearch, CircleCheck, Ban][i];
          return (
            <button
              key={label}
              className={"metric filter" + i}
              aria-pressed={filter === i}
              onClick={() => setFilter(i)}
            >
              <span>
                <Icon />
                {counts[i]}
              </span>
              {label}
            </button>
          );
        })}
      </div>
      <div className="quoteScore">
        <Quote />
        <strong>
          {audit.matched} of {audit.total} quotes match their source line
        </strong>
      </div>
      <p className="hint">
        A matching quote can still support the wrong conclusion. Check the wording before agreeing to
        work.
      </p>
      <Benchmark />
      <div aria-live="polite" className="auditList">
        {!rows.length && <p className="hint">No findings in this group.</p>}
        {rows.map(({ item, evidence, match, blockedReason }) => {
          const decision = result.decisions.find((d) => d.findingId === item.id);
          const held = result.conflicts.some((c) => c.relatedIds.includes(item.id));
          return (
            <article
              key={item.id}
              className={"auditRow " + item.status + (selected === item.id ? " selected" : "")}
            >
              <div className="auditTag">
                <span>{labels[item.topic]}</span>
                <strong className={blockedReason ? "attention" : "good"}>
                  {blockedReason ? "Blocked" : "Passed checks"}
                </strong>
              </div>
              <h3>{item.claim}</h3>
              {evidence ? (
                <button className="quote" onClick={() => inspect(item.id)}>
                  <b>L{item.lineId}</b>
                  <span>“{item.quote}”</span>
                </button>
              ) : (
                <p className="hint">
                  Reported quote on line {item.lineId} · “{item.quote}” ·{" "}
                  {match ? "Multiple matches" : "No match"}
                </p>
              )}
              <p className={blockedReason ? "blockReason" : "hint"}>{blockedReason || item.reason}</p>
              <small>
                Extracted as {item.status}
                {item.id.startsWith("source-product-") && " · Product separated by rule"}
                {held && " · Linked to a conflict"}
                {decision &&
                  (decision.action === "dismiss" ? " · Dismissed by you" : " · Edited by you")}
              </small>
            </article>
          );
        })}
      </div>
    </div>
  );
}
