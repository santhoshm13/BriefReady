import { backgroundNotes, supplied } from "./background";
import { consolidate, type Frame } from "./facts";
import { pricing, canonical, reference } from "./intent";
import type {
  VerificationResult,
  VerifiedFinding,
  Priority,
  Topic,
  Status,
  AnalysisResult,
} from "../contracts";
import { context, rank } from "./context";
import { topics } from "./topics";

export type Draft = {
  text: string;
  mode: string;
  data: VerificationResult;
  edits: Record<string, string | null>;
};
type Row = Omit<
  VerifiedFinding,
  "start" | "end" | "lineId" | "quote" | "status"
> & {
  start: number | null;
  end: number | null;
  lineId: number | null;
  quote: string | null;
  status: Status;
  source: string;
  statement?: Frame;
  priority: Priority;
  question: string;
  impact: string;
  origin: string;
  method: string;
  parentId?: string;
  resolution: string;
  title: string;
  description: string;
};
const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const words = (s: string) =>
  key(s)
    .split(" ")
    .filter((w) => w.length > 3)
    .map((w) => w.replace(/s$/, ""));
export function summarize(d: Draft) {
  const source =
    d.text || d.data.source || d.data.findings.map((f) => f.quote).join("\n");
  const { result: facts, conflicts } = consolidate(d.data.findings, source);
  const { domains, gaps, api, portfolio, work, focused, build } = context(
    facts,
    source,
  );
  const commercial = pricing(source);
  const notes = backgroundNotes(source);
  const coverageFacts = supplied(
    facts
      .filter((f) => f.status === "confirmed")
      .map((f) => f.quote)
      .join("\n"),
  );
  const estimate = commercial.intents[0];
  const rough = ["ballpark", "preliminary", "pricing"].includes(estimate);
  const rows: Row[] = [];
  for (const f of facts) {
    const clash =
      conflicts.has(f.id) ||
      facts.some(
        (g) =>
          g.status === "excluded" &&
          !g.phase &&
          f.status === "confirmed" &&
          canonical(g.claim) === canonical(f.claim),
      );
    const status = clash ? "unclear" : f.status;
    const reason = clash
      ? "Conflicting statements. Confirm the current scope."
      : f.reason;
    const question = /standard.*order/i.test(f.quote)
      ? "Should orders support pickup, delivery or both?"
      : clash
        ? "Which " +
          (f.statement.quantities[0]?.unit ?? "scope") +
          " requirement applies to this release?"
        : f.intent === "defect"
          ? "How can we reproduce the reported issue?"
          : f.topic === "timeline"
            ? "What calendar date should we use for “" + f.quote + "”?"
            : f.topic === "content"
              ? "Who will supply or create these materials?"
              : reference.test(f.quote)
                ? "Which aspects of “" + f.quote + "” should guide the work?"
                : "Is “" + f.claim + "” in scope, and under what conditions?";
    rows.push({
      ...f,
      status,
      reason,
      question,
      priority:
        clash || /standard.*order/i.test(f.quote) ? "critical" : "medium",
      impact: reason,
      source: f.claim,
      title: f.claim,
      description: reason,
      origin: "Client statement",
      method: f.id.startsWith("ai-")
        ? "Gemini + verification"
        : "Local verification",
      resolution: status === "unclear" ? "open" : "resolved",
    });
  }
  function gap(
    id: string,
    topic: Topic,
    title: string,
    question: string,
    impact: string,
    priority: Priority,
    status: Status,
    parentId?: string,
    method = "scoping rule",
  ) {
    rows.push({
      id,
      topic,
      title,
      claim: title,
      description: impact,
      source: "",
      question,
      impact,
      reason: impact,
      priority,
      status,
      parentId,
      method,
      origin: parentId ? "Domain inference" : "General scoping",
      resolution: "open",
      start: null,
      end: null,
      lineId: null,
      quote: null,
    });
  }
  for (const g of gaps) {
    const terms = words(g.title);
    if (
      facts.some(
        (f) =>
          f.status === "excluded" &&
          words(f.claim).some((w) => terms.includes(w)),
      )
    )
      continue;
    if (
      g.method === "Gemini inference" &&
      rows.some(
        (r) =>
          words(r.title).some((w) => terms.includes(w)) &&
          r.id !== g.parent?.id,
      )
    )
      continue;
    if (
      facts.some(
        (f) =>
          f.status === "excluded" &&
          words(f.claim).some((w) => words(g.question).includes(w)),
      )
    )
      continue;
    if (rows.some((r) => key(r.title) === key(g.title))) continue;
    gap(
      "gap-" + key(g.title),
      g.topic,
      g.title,
      g.question,
      g.impact,
      g.priority,
      g.kind,
      g.parent?.id,
      g.method,
    );
  }
  const bespoke =
    !work.length &&
    facts.find(
      (f) =>
        f.status !== "excluded" &&
        f.topic === "deliverables" &&
        f.intent === "service",
    );
  if (bespoke && !coverageFacts.volume)
    gap(
      "scope-volume",
      "deliverables",
      "Work volume",
      "For “" +
        bespoke.claim +
        "”, how many items or units of work should be included?",
      "Volume determines effort for this service.",
      "critical",
      "missing",
      bespoke.id,
    );
  if (bespoke && !coverageFacts.format)
    gap(
      "scope-output",
      "deliverables",
      "Handoff requirements",
      "What finished output and quality standard should we agree for “" +
        bespoke.claim +
        "”?",
      "Defines what will be accepted.",
      "high",
      "missing",
      bespoke.id,
    );
  for (const topic of Object.keys(topics) as Topic[]) {
    if (bespoke && ["features", "roles", "content"].includes(topic)) continue;
    if (focused && !build && ["features", "roles", "content"].includes(topic))
      continue;
    if (topic === "budget" && rough) continue;
    if (
      facts.some(
        (f) =>
          f.topic === topic &&
          f.status !== "excluded" &&
          !/^something$/i.test(f.quote) &&
          !(topic === "budget" && f.intent === "commercial"),
      )
    )
      continue;
    if (
      (topic === "content" && api) ||
      (topic === "features" && portfolio) ||
      rows.some((r) => r.parentId && r.topic === topic && topic === "features")
    )
      continue;
    const [label, q, opts] = topics[topic];
    const priority =
      topic === "deliverables"
        ? "critical"
        : topic === "features"
          ? "high"
          : rough
            ? "low"
            : topic === "acceptance" || topic === "timeline"
              ? "high"
              : "medium";
    gap(
      "missing-" + topic,
      topic,
      label,
      q +
        " Example choices (not agreed) — " +
        opts.map((v, i) => "ABC"[i] + ") " + v).join(", ") +
        ", or another answer.",
      "No agreed " + label.toLowerCase() + " recorded.",
      priority,
      "missing",
    );
  }
  const visible = rows
    .filter(
      (f) =>
        d.edits[f.id] !== null && (!f.parentId || d.edits[f.parentId] !== null),
    )
    .map((f) => {
      const answer = d.edits[f.id];
      return answer
        ? {
            ...f,
            claim: answer,
            title: answer,
            status: "confirmed" as const,
            reason: "User supplied",
            resolution: "resolved",
            origin: "User supplied",
          }
        : f;
    });
  const open = visible
    .filter((f) => f.resolution === "open")
    .sort((a, b) => rank[a.priority] - rank[b.priority]);
  const tasks = visible.filter(
    (f) =>
      f.status === "confirmed" &&
      ["deliverables", "features"].includes(f.topic) &&
      !f.parentId &&
      !notes.some(
        (n) =>
          f.start !== null &&
          f.end !== null &&
          f.start >= n.start &&
          f.end <= n.end &&
          n.role !== "technology",
      ) &&
      ![
        "commercial",
        "context",
        "reference",
        "constraint",
        "preference",
      ].includes(f.intent || "") &&
      (f.support !== "uncertain" || f.reason === "User supplied"),
  );
  const known =
    tasks.some((f) => f.topic === "deliverables") ||
    tasks.some((f) => /chatbot|automation|booking/i.test(f.claim));
  const critical = open.filter((f) => f.priority === "critical");
  const established = (topic: Topic) =>
    visible.some(
      (f) =>
        f.topic === topic &&
        f.status === "confirmed" &&
        f.intent !== "commercial",
    );
  const hasScope =
    known &&
    (work.length > 0 || (established("features") && established("roles"))) &&
    !d.data.partial &&
    !conflicts.size;
  const outcomes = {
    hourlyRate: commercial.intents.includes("hourly"),
    ballpark: known && !d.data.partial && !conflicts.size,
    proposal: hasScope && !critical.length,
    recurring:
      hasScope &&
      established("content") &&
      /\b(?:per (?:month|week)|weekly|monthly)\b/i.test(
        tasks.map((t) => t.claim).join(" "),
      ) &&
      !open.some((f) => rank[f.priority] < 2),
  };
  const fixedReady =
    hasScope &&
    established("timeline") &&
    established("acceptance") &&
    !open.some(
      (f) =>
        rank[f.priority] <= 1 ||
        ["roles", "content", "acceptance", "timeline"].includes(f.topic) ||
        f.phase === "conditional",
    );
  const implementationReady =
    fixedReady &&
    !open.some((f) => f.priority !== "low" && f.topic !== "budget");
  const readiness = !outcomes.ballpark
    ? "not ready"
    : estimate === "retainer"
      ? outcomes.recurring
        ? "ready"
        : "conditional"
      : estimate === "hourly"
        ? implementationReady
          ? "ready"
          : "conditional"
        : rough
          ? fixedReady
            ? "ready"
            : "conditional"
          : estimate === "proposal"
            ? outcomes.proposal
              ? fixedReady
                ? "ready"
                : "conditional"
              : "not ready"
            : (estimate === "fixed-price" ? fixedReady : implementationReady)
              ? "ready"
              : "not ready";
  const explanation = d.data.partial
    ? "Some evidence could not be verified. Review it before quoting."
    : !known
      ? "Confirm at least one deliverable or core service."
      : readiness === "conditional"
        ? "Document assumptions about " +
          open
            .slice(0, 3)
            .map((f) => f.claim)
            .join(", ") +
          " before estimating."
        : readiness === "ready"
          ? "No material blockers found for " + estimate + "."
          : "Resolve " +
            open
              .slice(0, 3)
              .map((f) => f.claim)
              .join(", ") +
            " before committing.";
  const pending = open.filter((f) => f.priority === "critical");
  const assumptions = (pending.length ? pending : open)
    .slice(0, 4)
    .map((f) => f.claim);
  const brief = Object.entries(topics)
    .map(
      ([k, [label]]) =>
        label +
        " — " +
        (visible
          .filter((f) => f.topic === k && f.status !== "excluded")
          .map((f) =>
            f.status === "confirmed"
              ? f.claim +
                (f.reason === "User supplied" ? " (user supplied)" : "")
              : f.claim + " (to be confirmed)",
          )
          .join(", ") || "Not applicable"),
    )
    .join("\n");
  const excluded = visible
    .filter((f) => f.status === "excluded")
    .map((f) => f.claim);
  const checklist = [
    ...new Map(
      tasks
        .filter(
          (f) =>
            !tasks.some(
              (t) =>
                t !== f &&
                t.intent === "service" &&
                t.start !== null &&
                t.end !== null &&
                f.start !== null &&
                f.end !== null &&
                t.start <= f.start &&
                t.end >= f.end &&
                t.quote !== f.quote &&
                !/^(pdf|png|svg)$/i.test(f.claim),
            ),
        )
        .map((f) => [canonical(f.claim), f.claim]),
    ).values(),
  ];
  const output =
    brief +
    "\n\nDeliverables\n" +
    (checklist.map((t) => "☐ " + t).join("\n") || "To be confirmed") +
    (excluded.length ? "\n\nExcluded or deferred\n" + excluded.join(", ") : "");
  const questions = [
    ...new Map(open.map((f) => [canonical(f.question), f.question])).values(),
  ].slice(0, 7);
  const coverage = new Set(
    visible
      .filter((f) => (f.quote || d.edits[f.id]) && f.intent !== "commercial")
      .map((f) => f.topic),
  ).size;
  return {
    visible,
    open,
    output,
    questions,
    coverage,
    domains,
    primaryDomain: domains[0],
    secondaryDomains: domains.slice(1),
    engagements: work.length ? work : ["unknown"],
    commercial,
    notes,
    coverageFacts,
    limitedCoverage: !work.length || !!d.data.partial,
    outcomes: {
      ...outcomes,
      fixedPrice: fixedReady,
      implementation: implementationReady,
    },
    implementationReady,
    estimate,
    readiness,
    explanation,
    assumptions,
    fixedReady,
    checklist,
    brief,
  };
}
export function analyzeReview(
  verified: VerificationResult,
): AnalysisResult & { analysis: ReturnType<typeof summarize> } {
  const a = summarize({ text: "", mode: "Gemini", data: verified, edits: {} });
  return {
    findings: verified.findings,
    blockedClaims: verified.blockedClaims,
    partial: verified.partial,
    analysis: a,
    decisions: [],
    questions: a.questions.map((question) => {
      const r = a.open.find((f) => f.question === question)!;
      return {
        question,
        findingId: r.id,
        priority: rank[r.priority] < 2 ? "blocker" : "risk",
        options:
          r.parentId || r.quote ? ["Other"] : [...topics[r.topic][2], "Other"],
      };
    }),
    brief: a.brief,
    coverage: a.coverage,
    checklist: a.checklist,
    warnings: [a.explanation],
  };
}
