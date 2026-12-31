import { LiveBenchmark } from "./live-benchmark";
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
      <LiveBenchmark/>
      <h3>Saved baseline</h3>
      <p className="hint">
        Recorded test run · {benchmark.date} · {benchmark.model}
      </p>
      <p className="hint">
        Live synthetic requests through the integrated API. Case 14 correctly rejected a greeting.
        Times include all 15 responses. Grades reflect evidence and scenario checks.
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
  origins,
  result,
  source,
  inspect,
  selected,
}: {
  origins?:string[];
  result: Review | null;
  source: string;
  inspect: (id: string) => void;
  selected: string;
}) {
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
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
  const search = query.trim().toLowerCase();
  const rows = audit.rows.filter(
    ({item, blockedReason}) =>
      (filter === 0 || (filter === 2 ? !!blockedReason : !blockedReason)) &&
      (!topic || topic === item.topic) &&
      [item.claim,item.quote,item.reason,blockedReason].some(value => value?.toLowerCase().includes(search)),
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
      {result.insights && <details className="decisionLog">
        <summary>Source analysis · {result.insights.estimate}</summary>
        <p className="hint">{result.insights.domains.join(" · ")}</p>
        <p className="hint">{result.insights.engagements.join(" · ")}</p>
        {result.telemetry && <p className="hint">{result.telemetry.attempts} API attempt(s)
          {result.telemetry.usage.map((u,i)=><span key={i}> · {u.model}
            {u.total !== undefined && " · " + u.total + " tokens"}
            {u.costUsd !== undefined && " · estimated $" + u.costUsd.toFixed(5)}</span>)}
        </p>}
      </details>}
      <div className="quoteScore">
        <Quote />
        <strong>
          {audit.matched} of {audit.total} quotes match their source line
        </strong>
      </div>
      {audit.total > 0 && <div className="auditMeter" aria-hidden="true">
        <span style={{width: audit.passed / audit.total * 100 + "%"}}/>
      </div>}
      <p className="hint">
        {audit.total > 0 && <strong>{Math.round(audit.passed / audit.total * 100)}% passed verification. </strong>}
        {audit.blocked ? "Blocked claims are left out of the brief and checklist." :
          "Check the meaning of each quote before agreeing to work."}
      </p>
      {result.decisions.length > 0 && (
        <details className="decisionLog">
          <summary>Current decisions ({result.decisions.length})</summary>
          {result.decisions.map(d => {
            const finding = result.findings.find(f => f.id === d.findingId);
            return <div key={d.findingId}>
              <strong>{finding?.claim ?? d.findingId}</strong>
              <p>{d.action === "dismiss" ? "Dismissed" : d.answer}</p>
            </div>;
          })}
        </details>
      )}
      <Benchmark />
      <div className="auditTools">
        <input type="search" aria-label="Search audit" placeholder="Search claims and quotes" value={query}
          onChange={e=>setQuery(e.target.value)} />
        <select aria-label="Audit topic" value={topic} onChange={e=>setTopic(e.target.value)}>
          <option value="">All topics</option>
          {Object.entries(labels).filter(([id]) => audit.rows.some(r => r.item.topic === id))
            .map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div className="auditTag">
        <span role="status">{rows.length} of {audit.total} findings shown</span>
        {(filter !== 0 || topic || query) && <button className="link" onClick={()=>{
          setFilter(0); setTopic(""); setQuery("");
        }}>Reset filters</button>}
      </div>
      <div className="auditList">
        {!rows.length && <p className="hint">No findings match these filters.</p>}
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
              {origins?.[item.lineId-1]&&<small>{origins[item.lineId-1]} · L{item.lineId}</small>}
              {item.evidence?.slice(1).map(e=><small key={e.start}>Also · {origins?.[e.lineId-1]||"Client message"} · L{e.lineId}</small>)}
              {evidence ? (
                <button className="quote" aria-pressed={selected === item.id} onClick={() => inspect(item.id)}>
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
              {blockedReason && <p className="hint">
                {!match ? "Check the original wording and line number before reanalyzing." :
                  !evidence ? "Add context around the repeated text to identify the intended passage." :
                  /number|count/i.test(blockedReason) ? "Ask the client to confirm the quantity in writing." :
                  "Check whether the client meant to include, postpone or exclude this item."}
              </p>}
              <small>
                Extracted as {item.status}
                {item.id.startsWith("local-") && " · Local matching"}
                {item.support && " · " + item.support}
                {item.phase && " · " + item.phase}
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
