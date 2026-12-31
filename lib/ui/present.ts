import type { Candidate, Status, Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { labels as rawTopicLabels, topics as topicOrder } from "@/lib/rules/questions";
import { auditEvidence } from "@/lib/ai/audit";

/** Formal institutional display labels for the 7 core scope dimensions. */
export const formalTopicLabels: Record<Topic, string> = {
  deliverables: "Deliverables",
  features: "Core Features",
  content: "Content Ownership",
  timeline: "Timeline",
  budget: "Constraints & Budget",
  roles: "Roles & Responsibilities",
  acceptance: "Definition of Done",
};

export const orderedTopics: Topic[] = [...topicOrder];

/** Format a 1-based backend lineId as a crisp monospace evidence identifier (S1, S2, ...). */
export function formatLineId(lineId: number | null | undefined): string {
  if (!lineId || lineId < 1) return "S—";
  return `S${lineId}`;
}

export type DisplayStatus = Status | "blocked";

export const statusMeta: Record<
  DisplayStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
    color: string;
    bg: string;
    text: string;
    border: string;
  }
> = {
  confirmed: {
    label: "Evidence Verified",
    shortLabel: "Confirmed",
    description: "Substantiated by verbatim source wording or formal user confirmation.",
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.16)",
    text: "#7DD3FC",
    border: "rgba(56, 189, 248, 0.35)",
  },
  unclear: {
    label: "Needs Clarification",
    shortLabel: "Unclear",
    description: "Contains ambiguous wording, relative timing, or unresolved conditions.",
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.16)",
    text: "#FCD34D",
    border: "rgba(245, 158, 11, 0.36)",
  },
  excluded: {
    label: "Out of Scope / Deferred",
    shortLabel: "Out of Scope",
    description: "Explicitly declined, negated, superseded, or deferred beyond initial release.",
    color: "#A78BFA",
    bg: "rgba(139, 92, 246, 0.16)",
    text: "#C4B5FD",
    border: "rgba(139, 92, 246, 0.36)",
  },
  missing: {
    label: "Missing Dependency",
    shortLabel: "Missing",
    description: "Core dimension absent from the client submission; clarification required.",
    color: "#F43F5E",
    bg: "rgba(244, 63, 94, 0.16)",
    text: "#FDA4AF",
    border: "rgba(244, 63, 94, 0.36)",
  },
  blocked: {
    label: "Blocked for Review",
    shortLabel: "Blocked",
    description: "Downgraded by deterministic quote, numeric, or negation verification rules.",
    color: "#F43F5E",
    bg: "rgba(244, 63, 94, 0.20)",
    text: "#FDA4AF",
    border: "rgba(244, 63, 94, 0.45)",
  },
};

export const supportLabels: Record<NonNullable<Candidate["support"]>, string> = {
  literal: "Literal Match",
  "model-reviewed": "Second-Pass Reviewed",
  uncertain: "Uncertain Support",
};

export const phaseLabels: Record<NonNullable<Candidate["phase"]>, string> = {
  future: "Deferred / Future Phase",
  superseded: "Superseded Statement",
  conditional: "Conditional Requirement",
};

export const intentLabels: Record<NonNullable<Candidate["intent"]>, string> = {
  service: "Service Scope",
  context: "Background Context",
  reference: "Reference Example",
  commercial: "Commercial Term",
  responsibility: "Accountability",
  constraint: "Constraint",
  defect: "Defect Report",
  preference: "Design Preference",
  requirement: "Functional Requirement",
};

/** Presentation-only lexical scanner for vague/ambiguous modifiers in client messages. */
const VAGUE_PATTERN =
  /\b(modern|quickly|asap|soon|urgent(?:ly)?|flexible|standard|maybe|later|clean|nice|simple|basic|some|few|around|roughly|approximately|tomorrow|overnight|today|soonest|professional|sleek|fast)\b/gi;

export interface TextSegment {
  text: string;
  vague: boolean;
}

export function splitVagueSegments(text: string): TextSegment[] {
  if (!text) return [];
  const out: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(VAGUE_PATTERN)) {
    const idx = match.index ?? 0;
    if (idx > last) out.push({ text: text.slice(last, idx), vague: false });
    out.push({ text: match[0], vague: true });
    last = idx + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), vague: false });
  return out;
}

export function countVagueTerms(text: string): number {
  if (!text) return 0;
  const matches = text.match(VAGUE_PATTERN);
  return matches ? matches.length : 0;
}

export function preScanSignal(quote: string | null | undefined): string {
  if (!quote) return "No source citation attached";
  const lower = quote.toLowerCase();
  if (/\b(do not|don't|don’t|no |without|not yet|won't|exclude|skip)\b/.test(lower)) {
    return "Negation or exclusion marker detected";
  }
  if (/\b(later|maybe|possibly|eventually|phase 2|future)\b/.test(lower)) {
    return "Deferral or conditional qualifier detected";
  }
  if (/\b(today|tomorrow|asap|soon|quickly|urgent|next week)\b/.test(lower)) {
    return "Relative schedule expression detected";
  }
  if (/\b(actually|instead|changed|updated)\b/.test(lower)) {
    return "Amendment or override indicator detected";
  }
  if (/\b(\d+|₹|\$|€|£|inr|usd)\b/.test(lower)) {
    return "Quantitative or commercial value detected";
  }
  return "Declarative requirement phrasing";
}

export function getDeterministicCode(blockedReason: string | null, status: Status, isManual: boolean): string {
  if (isManual) return "USR-OVR";
  if (blockedReason) {
    if (/negat|exclu/i.test(blockedReason)) return "DET-NEG";
    if (/number|count|digit/i.test(blockedReason)) return "DET-NUM";
    if (/quote|match|line|offset/i.test(blockedReason)) return "DET-QTE";
    return "DET-BLK";
  }
  if (status === "missing") return "GAP-REQ";
  if (status === "excluded") return "VER-EXC";
  if (status === "unclear") return "VER-AMB";
  return "VER-EXA";
}

/** Client-side chart datasets computed strictly from existing Review + auditEvidence output. */
export interface DistributionDatum {
  key: DisplayStatus;
  name: string;
  count: number;
  percent: number;
  color: string;
}

export interface DimensionChartDatum {
  topic: Topic;
  label: string;
  rawLabel: string;
  verified: number;
  unclear: number;
  excluded: number;
  missing: number;
  notApplicable: boolean;
  resolved: boolean;
  stateLabel: string;
}

export interface GuardrailChartDatum {
  name: string;
  count: number;
  color: string;
  description: string;
}

export function computeInsightsMetrics(source: string, review: Review, activeRows: Array<{ status: Status; manual: boolean }>) {
  const audit = auditEvidence(source, review);
  const confirmed = activeRows.filter((r) => r.status === "confirmed").length;
  const unclear = activeRows.filter((r) => r.status === "unclear").length;
  const excluded = activeRows.filter((r) => r.status === "excluded").length;
  const missing = activeRows.filter((r) => r.status === "missing").length;
  const blocked = audit.blocked;
  const totalForDist = Math.max(1, confirmed + unclear + excluded + missing + blocked);

  const distribution: DistributionDatum[] = [
    {
      key: "confirmed",
      name: "Confirmed",
      count: confirmed,
      percent: Math.round((confirmed / totalForDist) * 100),
      color: statusMeta.confirmed.color,
    },
    {
      key: "unclear",
      name: "Unclear",
      count: unclear,
      percent: Math.round((unclear / totalForDist) * 100),
      color: statusMeta.unclear.color,
    },
    {
      key: "excluded",
      name: "Out of Scope / Later",
      count: excluded,
      percent: Math.round((excluded / totalForDist) * 100),
      color: statusMeta.excluded.color,
    },
    {
      key: "missing",
      name: "Missing",
      count: missing,
      percent: Math.round((missing / totalForDist) * 100),
      color: statusMeta.missing.color,
    },
    {
      key: "blocked",
      name: "Blocked / Downgraded",
      count: blocked,
      percent: Math.round((blocked / totalForDist) * 100),
      color: "#BE123C",
    },
  ];

  const dimensions: DimensionChartDatum[] = review.dimensions.map((d) => {
    const verified = d.agreed.length;
    const unclearCount = d.pending.filter((p) => p !== rawTopicLabels[d.topic]).length;
    const missingCount = d.dismissed
      ? 0
      : d.pending.length > 0 && verified === 0 && d.excluded.length === 0
        ? 1
        : d.status === "missing"
          ? 1
          : 0;
    const excludedCount = d.excluded.length;
    const stateLabel = d.dismissed
      ? "Not Applicable"
      : d.resolved
        ? "Resolved"
        : d.status === "partial"
          ? "Partially Addressed"
          : d.status === "ambiguous"
            ? "Ambiguous Evidence"
            : "Missing";
    return {
      topic: d.topic,
      label: formalTopicLabels[d.topic],
      rawLabel: rawTopicLabels[d.topic],
      verified,
      unclear: d.dismissed ? 0 : Math.max(unclearCount, d.status === "ambiguous" ? 1 : 0),
      excluded: excludedCount,
      missing: d.dismissed ? 0 : missingCount,
      notApplicable: d.dismissed,
      resolved: d.resolved,
      stateLabel,
    };
  });

  const negationAlerts = audit.rows.filter(
    (r) => r.item.status === "excluded" || (r.blockedReason && /negat|exclu|defer/i.test(r.blockedReason)),
  ).length;
  const conflictAlerts = review.conflicts.length;
  const guardrailAlerts = negationAlerts + conflictAlerts;

  const guardrails: GuardrailChartDatum[] = [
    {
      name: "Verified Verbatim",
      count: audit.matched - audit.rows.filter((r) => r.blockedReason && r.match).length,
      color: "#38BDF8",
      description: "Exact unique citation located on referenced source line.",
    },
    {
      name: "Blocked / Downgraded",
      count: audit.blocked,
      color: "#F43F5E",
      description: "Claims withheld from confirmed scope pending human review.",
    },
    {
      name: "Negation & Scope Alerts",
      count: guardrailAlerts,
      color: "#F59E0B",
      description: "Exclusions, deferrals, and deadline-vs-scope conflicts flagged.",
    },
  ];

  const referencedTopics = review.coverage;
  const resolvedTopics = review.readiness.resolved;
  const blockerTopics = Array.from(
    new Set(review.quoteGuidance.steps.map((s) => formalTopicLabels[s.topic])),
  );

  return {
    audit,
    distribution,
    dimensions,
    guardrails,
    referencedTopics,
    resolvedTopics,
    blockerTopics,
    counts: { confirmed, unclear, excluded, missing, blocked, conflicts: conflictAlerts, negationAlerts },
    passRate: audit.total > 0 ? Math.round((audit.passed / audit.total) * 100) : 0,
  };
}

/** Formal two-part readiness summary for banners & callouts. */
export function readinessLabel(review: Review | null): {
  tone: "confirmed" | "unclear" | "missing";
  headline: string;
  detail: string;
} {
  if (!review) {
    return {
      tone: "unclear",
      headline: "Awaiting Source Submission",
      detail: "Submit a client message or load a reference case to generate a verified baseline.",
    };
  }
  if (review.partial) {
    return {
      tone: "unclear",
      headline: "Partial Evidence — Review Required",
      detail:
        review.mode === "local"
          ? "Local deterministic matching provides limited coverage. Run Gemini analysis prior to issuing a quotation."
          : "One or more extraction segments could not be fully verified. Inspect the Verification Audit before quoting.",
    };
  }
  if (review.readiness.readyToQuote) {
    return {
      tone: "confirmed",
      headline: "Ready for Quotation",
      detail:
        review.questions.length > 0
          ? "Core dependencies are resolved. Optional scope clarifications remain available prior to engagement."
          : "All core scope dimensions and critical dependencies are resolved.",
    };
  }
  return {
    tone: "missing",
    headline: "Action Required — Pending Clarification",
    detail: review.quoteGuidance.summary,
  };
}
