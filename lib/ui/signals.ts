import type { Status, Topic } from "@/lib/contracts";
import type { Review } from "@/lib/rules";
import { topics as topicOrder } from "@/lib/rules/questions";
import { auditEvidence } from "@/lib/ai/audit";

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

export function formatLineId(lineId: number | null | undefined): string {
  return lineId && lineId > 0 ? `S${lineId}` : "S—";
}

export type DisplayStatus = Status | "blocked";

export const statusMeta: Record<
  DisplayStatus,
  {
    label: string;
    bg: string;
    border: string;
    borderStyle: "solid" | "dotted" | "dashed";
    text: string;
    accent: string;
  }
> = {
  confirmed: {
    label: "Confirmed",
    bg: "#EDE0D4",
    border: "#7F5539",
    borderStyle: "solid",
    text: "#2C221B",
    accent: "#7F5539",
  },
  unclear: {
    label: "Needs Clarification",
    bg: "#E6CCB2",
    border: "#9C6644",
    borderStyle: "dotted",
    text: "#2C221B",
    accent: "#9C6644",
  },
  excluded: {
    label: "Out of Scope / Later",
    bg: "#D5BDAF",
    border: "#B08968",
    borderStyle: "solid",
    text: "#2C221B",
    accent: "#56483E",
  },
  missing: {
    label: "Missing",
    bg: "#EDEDE9",
    border: "#B08968",
    borderStyle: "dashed",
    text: "#56483E",
    accent: "#6E6158",
  },
  blocked: {
    label: "Blocked for Review",
    bg: "#E3D5CA",
    border: "#9C6644",
    borderStyle: "solid",
    text: "#2C221B",
    accent: "#7F5539",
  },
};

/* ===== Live Pre-Analysis X-Ray Signals (Client-Side Only, Zero API Cost) ===== */

const VAGUE_RE =
  /\b(modern|simple|asap|standard|quickly|soon|urgent(?:ly)?|clean|nice|basic|flexible|rough(?:ly)?|around|approximately|some|few|fast|sleek|professional)\b/gi;
const NEG_RE =
  /\b(do not|don't|don’t|not yet|without|no |never|exclude|skip|later|maybe|possibly|eventually|phase\s*2|defer)\b/gi;
const FACT_RE =
  /(?:₹|\$|€|£)\s?\d[\d,.]*|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?\b|\b(?:tomorrow|today|next week|next month)\b|\b\d+\s*(?:pages?|screens?|revisions?|days?|weeks?|months?|hours?|km|mins?|minutes?)\b|\b\d[\d,.]*\s*(?:inr|usd|eur|gbp)\b/gi;

export interface SignalToken {
  text: string;
  kind: "plain" | "vague" | "neg" | "fact";
}

export interface IntakeSignals {
  lines: number;
  words: number;
  chars: number;
  lengthState: "empty" | "short" | "optimal" | "near" | "over";
  lengthLabel: string;
  vagueTerms: string[];
  negationTerms: string[];
  factTerms: string[];
}

function uniqueLower(matches: RegExpMatchArray | null): string[] {
  if (!matches) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function scanIntakeSignals(text: string): IntakeSignals {
  const trimmed = text.trim();
  const chars = text.length;
  const lines = text ? text.split(/\r\n?|\n/).length : 0;
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  let lengthState: IntakeSignals["lengthState"] = "empty";
  let lengthLabel = "Awaiting message";
  if (chars > 5000) {
    lengthState = "over";
    lengthLabel = "Exceeds 5,000-character limit";
  } else if (trimmed.length === 0) {
    lengthState = "empty";
    lengthLabel = "Awaiting message";
  } else if (trimmed.length < 8) {
    lengthState = "short";
    lengthLabel = "Too short for scoping";
  } else if (chars > 4200) {
    lengthState = "near";
    lengthLabel = "Approaching limit";
  } else {
    lengthState = "optimal";
    lengthLabel = "Optimal for analysis";
  }
  return {
    lines,
    words,
    chars,
    lengthState,
    lengthLabel,
    vagueTerms: uniqueLower(text.match(VAGUE_RE)),
    negationTerms: uniqueLower(text.match(NEG_RE)),
    factTerms: uniqueLower(text.match(FACT_RE)),
  };
}

export function tokenizeSignals(line: string): SignalToken[] {
  if (!line) return [];
  const spans: Array<{ start: number; end: number; kind: SignalToken["kind"] }> = [];
  const collect = (re: RegExp, kind: SignalToken["kind"]) => {
    const local = new RegExp(re.source, re.flags);
    for (const m of line.matchAll(local)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (end > start) spans.push({ start, end, kind });
    }
  };
  collect(NEG_RE, "neg");
  collect(FACT_RE, "fact");
  collect(VAGUE_RE, "vague");
  spans.sort((a, b) => a.start - b.start || (a.kind === "neg" ? -1 : 1));
  const merged: typeof spans = [];
  for (const s of spans) {
    const prev = merged.at(-1);
    if (prev && s.start < prev.end) continue;
    merged.push(s);
  }
  const tokens: SignalToken[] = [];
  let cursor = 0;
  for (const s of merged) {
    if (s.start > cursor) tokens.push({ text: line.slice(cursor, s.start), kind: "plain" });
    tokens.push({ text: line.slice(s.start, s.end), kind: s.kind });
    cursor = s.end;
  }
  if (cursor < line.length) tokens.push({ text: line.slice(cursor), kind: "plain" });
  return tokens;
}

/* ===== Word-Level Diff (Client-Side, Warm Sandal Palette) ===== */

export interface DiffSegment {
  text: string;
  kind: "same" | "add" | "remove";
}

export function diffWords(before: string, after: string): DiffSegment[] {
  const a = before.split(/(\s+)/);
  const b = after.split(/(\s+)/);
  const n = a.length;
  const m = b.length;
  // Cap matrix for huge strings; fall back to clean line diff
  if (n * m > 40000) {
    return diffLinesSimple(before, after);
  }
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ text: a[i], kind: "same" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ text: a[i], kind: "remove" });
      i++;
    } else {
      raw.push({ text: b[j], kind: "add" });
      j++;
    }
  }
  while (i < n) raw.push({ text: a[i++], kind: "remove" });
  while (j < m) raw.push({ text: b[j++], kind: "add" });

  // Coalesce adjacent segments of identical kind
  const out: DiffSegment[] = [];
  for (const seg of raw) {
    const prev = out.at(-1);
    if (prev && prev.kind === seg.kind) prev.text += seg.text;
    else out.push({ ...seg });
  }
  return out;
}

function diffLinesSimple(before: string, after: string): DiffSegment[] {
  const aLines = before.split(/\r\n?|\n/);
  const bLines = after.split(/\r\n?|\n/);
  const bSet = new Set(bLines);
  const aSet = new Set(aLines);
  const out: DiffSegment[] = [];
  for (const line of aLines) {
    if (!bSet.has(line)) out.push({ text: line + "\n", kind: "remove" });
  }
  for (const line of bLines) {
    out.push({ text: line + "\n", kind: aSet.has(line) ? "same" : "add" });
  }
  return out;
}

/* ===== Scope Instruments Data Builders (Strictly From Real Parsed Output) ===== */

export function relativeTimeLabel(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return new Date(iso).toLocaleDateString();
  const min = Math.floor(ms / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function ruleLabelForBlocked(reason: string): string {
  if (/negat|exclu|defer/i.test(reason)) return "Negation & Exclusion Guard";
  if (/number|count|digit|page/i.test(reason)) return "Numeric Consistency Guard";
  if (/quote|match|line|offset/i.test(reason)) return "Verbatim Offset Gate";
  if (/conflict|clash/i.test(reason)) return "Scope / Schedule Clash Gate";
  return "Deterministic Verification Gate";
}

export function computeScopeMetrics(source: string, review: Review) {
  const audit = auditEvidence(source, review);
  const blockerIds = new Set(review.readiness.blockers);
  const dealBreakerTopics = new Set(review.quoteGuidance.steps.map((s) => s.topic));
  const blockedCount = audit.blocked;
  const conflictCount = review.conflicts.length;
  const passedExact = audit.rows.filter((r) => !r.blockedReason && r.match).length;

  const dealBreakersCleared =
    !review.partial &&
    review.readiness.blockers.length === 0 &&
    review.dimensions.some((d) => d.topic === "deliverables" && d.agreed.length > 0);

  return {
    audit,
    blockerIds,
    dealBreakerTopics,
    blockedCount,
    conflictCount,
    passedExact,
    dealBreakersCleared,
  };
}
