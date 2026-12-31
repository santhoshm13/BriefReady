import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { z } from "zod";
import { POST } from "../app/api/analyze/route";
import { promptVersion } from "../lib/ai/prompt";
import { localReview } from "../lib/analysis/local";
import { analyzeReview } from "../lib/analysis/review";
import type { AnalysisResult, Topic } from "../lib/contracts";
import type { summarize } from "../lib/analysis/review";

type EngineMode = "ai" | "local";
type RunMode = EngineMode | "both";
type CaseVerdict = "unscored" | "pass" | "partial_pass" | "fail" | "execution_error";

type RawReview = AnalysisResult & { mode?:string;telemetry?:{usage:import("../lib/contracts").Usage[];attempts:number}; analysis: ReturnType<typeof summarize> };

interface NormalizedCase {
  id: string;
  category: string | null;
  channel: string | null;
  input: string;
  vaguenessLevel: string | null;
  riskScore: number | null;
  quotingRisks: string[];
  expectedConfirmed: string[] | null;
  expectedUnclear: string[] | null;
  expectedMissing: string[] | null;
  expectedExcluded: string[] | null;
  expectedQuestions: string[] | null;
  expectedPriorities: Record<string, string> | null;
  expectedQuoteReadiness: string | null;
  sourceFields: string[];
}

interface MatchPair {
  expected: string;
  actual: string;
  score: number;
  method: "automated_lexical" | "semantic_review";
  rationale?: string;
}

interface ClassificationMetrics {
  scored: boolean;
  reason?: string;
  tp: number;
  fp: number;
  fn: number;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  precisionDenominator: string;
  recallDenominator: string;
  matchedPairs: MatchPair[];
  unmatchedExpected: string[];
  unmatchedActual: string[];
}

interface SemanticJudgmentCase {
  outputHash: string;
  missingStrict: {
    matchedPairs: { expected: string; actual: string; rationale: string }[];
    unmatchedExpected: string[];
    unmatchedActual: { text: string; classification: "plausible_unlisted" | "irrelevant_or_redundant" | "wrong_domain"; rationale: string }[];
  };
  openGapsIncludingUnclear: {
    matchedPairs: { expected: string; actual: string; actualStatus: "missing" | "unclear"; rationale: string }[];
    unmatchedExpected: string[];
  };
  questions: {
    top1Relevant: boolean;
    top1Rationale: string;
    matchedPairs: { expected: string; actual: string; rationale: string }[];
    unmatchedExpected: string[];
    unmatchedActual: string[];
  };
  domainAssessment: {
    expectedCategory: string | null;
    actualDomains: string[];
    verdict: "accurate" | "partial" | "inaccurate" | "generic_fallback";
    rationale: string;
  };
  hallucinatedOrUnsupported: { text: string; rationale: string }[];
  duplicateSemanticPairs: { a: string; b: string; rationale: string }[];
  scopeOrExclusionErrors: { text: string; rationale: string }[];
  notes: string;
}

interface SemanticJudgmentFile {
  version: string;
  reviewer: string;
  createdAt: string;
  cases: Record<string, SemanticJudgmentCase>;
}

interface EvidenceCheck {
  secondary:{total:number;valid:number;errors:string[]};
  totalQuotedFindings: number;
  exactQuoteMatches: number;
  exactLineMatches: number;
  quoteErrors: { findingId: string; quote: string; actualSlice: string; start: number; end: number }[];
  lineErrors: { findingId: string; expectedLineId: number; computedLineId: number; quote: string }[];
  blockedClaimsCount: number;
}

interface SchemaCheck {
  valid: boolean;
  errors: string[];
  apiFindingsIncludeMissing: boolean;
  analysisVisibleCount: number;
}

interface NormalizedOutput {
  domains: string[];
  estimate: string;
  readiness: string;
  fixedReady: boolean;
  explanation: string;
  coverage: number;
  assumptions: string[];
  confirmed: { id: string; claim: string; topic: Topic; quote: string | null; lineId: number | null; reason: string; origin: string; priority: string }[];
  unclearQuoted: { id: string; claim: string; topic: Topic; quote: string | null; lineId: number | null; reason: string; origin: string; priority: string; question: string }[];
  unclearGaps: { id: string; claim: string; topic: Topic; reason: string; origin: string; priority: string; question: string; parentId?: string }[];
  missing: { id: string; claim: string; topic: Topic; reason: string; origin: string; priority: string; question: string; parentId?: string }[];
  excluded: { id: string; claim: string; topic: Topic; quote: string | null; lineId: number | null; reason: string; origin: string }[];
  openAll: { id: string; claim: string; status: string; topic: Topic; priority: string; origin: string; quote: string | null; question: string; parentId?: string }[];
  questions: { findingId: string; question: string; priority: string; options: string[] }[];
  checklist: string[];
  blockedClaims: { id: string; claim: string; quote: string; lineId: number; status: string; blockedReason: string }[];
  brief: string;
  warnings: string[];
}

interface CaseResult {
  id: string;
  engine: EngineMode;
  category: string | null;
  channel: string | null;
  vaguenessLevel: string | null;
  riskScore: number | null;
  clientInput: string;
  status: CaseVerdict;
  error: { code: string; message: string; httpStatus?: number; retryable?: boolean; attempts: number } | null;
  latencyMs: number;
  attempts: number;
  tokenUsage: { available: boolean; note: string; telemetry?: RawReview["telemetry"] }; coverageMode?:string;
  estimatedCostUsd: number|null;
  outputHash: string | null;
  schemaCheck: SchemaCheck | null;
  evidenceCheck: EvidenceCheck | null;
  duplicateCheck: { blockedDuplicateCount:number;exactDuplicateCount: number; totalRows: number; duplicates: string[] } | null;
  riskReadinessCheck: {
    hasExplicitGroundTruth: boolean;
    highRiskFlaggedReady: boolean | null;
    note: string;
  } | null;
  expected: {
    confirmed: string[] | null;
    unclear: string[] | null;
    missing: string[] | null;
    excluded: string[] | null;
    questions: string[] | null;
    quotingRisks: string[];
    priorities: Record<string, string> | null;
    quoteReadiness: string | null;
  };
  actual: NormalizedOutput | null;
  automatedMetrics: {
    confirmed: ClassificationMetrics;
    unclear: ClassificationMetrics;
    missingStrict: ClassificationMetrics;
    missingOrUnclearGaps: ClassificationMetrics;
    excluded: ClassificationMetrics;
    questionsTop7: {
      scored: boolean;
      tp: number;
      fp: number;
      fn: number;
      precision: number | null;
      recall: number | null;
      f1: number | null;
      top1Matched: boolean | null;
      matchedPairs: MatchPair[];
      unmatchedExpected: string[];
      unmatchedActual: string[];
    };
  } | null;
  semanticReview: SemanticJudgmentCase | null;
  semanticMetrics: {
    missingStrict: ClassificationMetrics;
    openGapsIncludingUnclear: {
      tp: number;
      fn: number;
      recall: number | null;
      recallDenominator: string;
      matchedPairs: { expected: string; actual: string; actualStatus: string; rationale: string }[];
      unmatchedExpected: string[];
    };
    questions: {
      tp: number;
      fp: number;
      fn: number;
      precision: number | null;
      recall: number | null;
      f1: number | null;
      top1Relevant: boolean;
    };
    plausibleUnlistedMissingCount: number;
    irrelevantMissingCount: number;
    wrongDomainMissingCount: number;
    hallucinatedCount: number;
    semanticDuplicatePairCount: number;
    scopeErrorCount: number;
  } | null;
  seriousFailureReasons: string[];
  failureExplanation: string[];
}

const VALID_TOPICS = ["deliverables", "features", "content", "timeline", "budget", "roles", "acceptance"] as const;
const VALID_STATUSES = ["confirmed", "unclear", "missing", "excluded"] as const;
const VALID_PRIORITIES = ["critical", "high", "medium", "low"] as const;
const VALID_READINESS = ["ready", "conditional", "not ready"] as const;

const ApiResponseSchema = z.object({
  findings: z.array(z.object({
    id: z.string().min(1),
    topic: z.enum(VALID_TOPICS),
    status: z.enum(VALID_STATUSES),
    claim: z.string().min(1),
    reason: z.string().min(1),
    quote: z.string().nullable(),
    lineId: z.number().int().positive().nullable(),
    start: z.number().int().nonnegative().nullable(),
    end: z.number().int().nonnegative().nullable(),
  })),
  blockedClaims: z.array(z.object({
    id: z.string(),
    claim: z.string(),
    quote: z.string(),
    lineId: z.number().int(),
    status: z.string(),
    blockedReason: z.string(),
  })),
  decisions: z.array(z.unknown()),
  questions: z.array(z.object({
    findingId: z.string().min(1),
    question: z.string().min(1),
    options: z.array(z.string()),
    priority: z.enum(["blocker", "risk"]),
  })),
  checklist: z.array(z.string()),
  brief: z.string(),
  coverage: z.number().int().min(0).max(7),
  warnings: z.array(z.string()),
  analysis: z.object({
    domains: z.array(z.string()),
    estimate: z.string(),
    readiness: z.enum(VALID_READINESS),
    fixedReady: z.boolean(),
    explanation: z.string(),
    assumptions: z.array(z.string()),
    coverage: z.number().int().min(0).max(7),
    visible: z.array(z.object({
      id: z.string(),
      topic: z.enum(VALID_TOPICS),
      status: z.enum(VALID_STATUSES),
      claim: z.string(),
      reason: z.string(),
      priority: z.enum(VALID_PRIORITIES),
      origin: z.string(),
      question: z.string(),
      quote: z.string().nullable(),
      lineId: z.number().int().positive().nullable(),
      start: z.number().int().nonnegative().nullable(),
      end: z.number().int().nonnegative().nullable(),
      parentId: z.string().optional(),
    })),
    open: z.array(z.object({
      id: z.string(),
      claim: z.string(),
      status: z.enum(VALID_STATUSES),
      topic: z.enum(VALID_TOPICS),
      priority: z.enum(VALID_PRIORITIES),
      origin: z.string(),
      quote: z.string().nullable(),
      question: z.string(),
      parentId: z.string().optional(),
    })),
  }),
});

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "for", "in", "on", "at", "by", "with",
  "from", "as", "is", "are", "be", "been", "being", "that", "this", "these", "those",
  "it", "its", "what", "which", "who", "whom", "where", "when", "how", "why",
  "should", "would", "could", "can", "will", "shall", "may", "might", "must", "do",
  "does", "did", "have", "has", "had", "need", "needs", "needed", "want", "wants",
  "there", "their", "your", "our", "you", "we", "they", "if", "whether", "into",
  "about", "already", "also", "any", "all", "such", "other", "than", "then",
  "example", "choices", "not", "agreed", "another", "answer", "no", "recorded",
  "include", "included", "launch", "first", "version", "ready", "initial", "exact",
  "current", "final", "target", "existing", "specific", "number", "total", "per",
]);

function stemToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) return token.slice(0, -3) + "y";
  if (token.endsWith("ing") && token.length > 5) return token.slice(0, -3);
  if (token.endsWith("tion") && token.length > 6) return token.slice(0, -4) + "t";
  if (token.endsWith("ment") && token.length > 6) return token.slice(0, -4);
  if (token.endsWith("es") && token.length > 4) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 3) return token.slice(0, -1);
  return token;
}

function tokenize(text: string): Set<string> {
  const clean = text
    .split("Example choices (not agreed)")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ");
  const out = new Set<string>();
  for (const raw of clean.split(/\s+/)) {
    if (raw.length < 2 || STOP_WORDS.has(raw)) continue;
    out.add(stemToken(raw));
  }
  return out;
}

function lexicalSimilarity(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const token of ta) {
    if (tb.has(token)) overlap++;
  }
  if (!overlap) return 0;
  // Harmonic combination of coverage on both sides to prevent single-word generic false matches.
  return (2 * overlap) / (ta.size + tb.size);
}

function computePrc(tp: number, fp: number, fn: number) {
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const recall = tp + fn > 0 ? tp / (tp + fn) : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : tp + fp > 0 && tp + fn > 0
        ? 0
        : null;
  return { precision, recall, f1 };
}

function oneToOneLexicalMatch(
  expected: string[],
  actual: string[],
  threshold = 0.34,
): { matchedPairs: MatchPair[]; unmatchedExpected: string[]; unmatchedActual: string[] } {
  const candidates: { ei: number; ai: number; score: number }[] = [];
  for (let ei = 0; ei < expected.length; ei++) {
    for (let ai = 0; ai < actual.length; ai++) {
      const score = lexicalSimilarity(expected[ei], actual[ai]);
      if (score >= threshold) candidates.push({ ei, ai, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.ei - b.ei || a.ai - b.ai);
  const usedE = new Set<number>();
  const usedA = new Set<number>();
  const matchedPairs: MatchPair[] = [];
  for (const c of candidates) {
    if (usedE.has(c.ei) || usedA.has(c.ai)) continue;
    usedE.add(c.ei);
    usedA.add(c.ai);
    matchedPairs.push({
      expected: expected[c.ei],
      actual: actual[c.ai],
      score: Number(c.score.toFixed(4)),
      method: "automated_lexical",
    });
  }
  return {
    matchedPairs,
    unmatchedExpected: expected.filter((_, i) => !usedE.has(i)),
    unmatchedActual: actual.filter((_, i) => !usedA.has(i)),
  };
}

function unscoredMetric(reason: string): ClassificationMetrics {
  return {
    scored: false,
    reason,
    tp: 0,
    fp: 0,
    fn: 0,
    precision: null,
    recall: null,
    f1: null,
    precisionDenominator: "0 (unscored)",
    recallDenominator: "0 (unscored)",
    matchedPairs: [],
    unmatchedExpected: [],
    unmatchedActual: [],
  };
}

function scoredMetric(expected: string[], actual: string[], threshold = 0.34): ClassificationMetrics {
  const { matchedPairs, unmatchedExpected, unmatchedActual } = oneToOneLexicalMatch(expected, actual, threshold);
  const tp = matchedPairs.length;
  const fp = unmatchedActual.length;
  const fn = unmatchedExpected.length;
  const { precision, recall, f1 } = computePrc(tp, fp, fn);
  return {
    scored: true,
    tp,
    fp,
    fn,
    precision,
    recall,
    f1,
    precisionDenominator: `${tp + fp} (predicted items)`,
    recallDenominator: `${tp + fn} (expected items)`,
    matchedPairs,
    unmatchedExpected,
    unmatchedActual,
  };
}

function readStringArray(obj: Record<string, unknown>, keys: string[]): string[] | null {
  for (const k of keys) {
    const val = obj[k];
    if (Array.isArray(val) && val.every((x) => typeof x === "string")) return val;
  }
  return null;
}

function readStringOrNull(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    if (typeof obj[k] === "string") return obj[k] as string;
  }
  return null;
}

function loadDataset(datasetPath: string): { meta: { name: string; version: string | null; description: string | null; path: string; sha256: string }; cases: NormalizedCase[] } {
  const rawBuffer = readFileSync(datasetPath);
  const sha256 = createHash("sha256").update(rawBuffer).digest("hex");
  const parsed: unknown = JSON.parse(rawBuffer.toString("utf8"));

  let rawCases: unknown[];
  let name = path.basename(datasetPath);
  let version: string | null = null;
  let description: string | null = null;

  if (Array.isArray(parsed)) {
    rawCases = parsed;
  } else if (parsed && typeof parsed === "object") {
    const rec = parsed as Record<string, unknown>;
    name = readStringOrNull(rec, ["dataset_name", "name", "title"]) ?? name;
    version = readStringOrNull(rec, ["version"]);
    description = readStringOrNull(rec, ["description"]);
    const arr = rec.test_cases ?? rec.cases ?? rec.items;
    if (!Array.isArray(arr)) throw new Error("Unsupported dataset JSON: missing test_cases array.");
    rawCases = arr;
  } else {
    throw new Error("Unsupported dataset JSON root type.");
  }

  const cases: NormalizedCase[] = rawCases.map((entry, idx) => {
    if (!entry || typeof entry !== "object") throw new Error(`Invalid test case at index ${idx}`);
    const obj = entry as Record<string, unknown>;
    const input = readStringOrNull(obj, ["client_message", "input", "message", "text"]);
    if (!input) throw new Error(`Test case ${idx} missing client input text.`);
    const id = String(obj.id ?? `CASE-${String(idx + 1).padStart(3, "0")}`);
    const prioritiesRaw = obj.expected_priorities ?? obj.priorities;
    const expectedPriorities =
      prioritiesRaw && typeof prioritiesRaw === "object" && !Array.isArray(prioritiesRaw)
        ? Object.fromEntries(Object.entries(prioritiesRaw as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
        : null;
    return {
      id,
      category: readStringOrNull(obj, ["category", "domain"]),
      channel: readStringOrNull(obj, ["channel"]),
      input,
      vaguenessLevel: readStringOrNull(obj, ["vagueness_level", "vagueness"]),
      riskScore: typeof obj.risk_score === "number" ? obj.risk_score : null,
      quotingRisks: readStringArray(obj, ["quoting_risks"]) ?? [],
      expectedConfirmed: readStringArray(obj, ["expected_confirmed_requirements", "expected_confirmed", "confirmed"]),
      expectedUnclear: readStringArray(obj, ["expected_unclear_requirements", "expected_unclear", "unclear"]),
      expectedMissing: readStringArray(obj, ["expected_missing_requirements", "expected_missing", "missing_information", "missing"]),
      expectedExcluded: readStringArray(obj, ["expected_out_of_scope_requirements", "expected_excluded", "out_of_scope", "excluded"]),
      expectedQuestions: readStringArray(obj, ["expected_blocker_questions", "recommended_clarifying_questions", "expected_questions"]),
      expectedPriorities,
      expectedQuoteReadiness: readStringOrNull(obj, ["expected_quote_readiness", "quote_readiness", "expected_readiness"]),
      sourceFields: Object.keys(obj),
    };
  });

  return { meta: { name, version, description, path: datasetPath, sha256 }, cases };
}

function normalizeOutput(raw: RawReview): NormalizedOutput {
  const { analysis } = raw;
  return {
    domains: analysis.domains,
    estimate: analysis.estimate,
    readiness: analysis.readiness,
    fixedReady: analysis.fixedReady,
    explanation: analysis.explanation,
    coverage: analysis.coverage,
    assumptions: analysis.assumptions,
    confirmed: analysis.visible
      .filter((f) => f.status === "confirmed")
      .map((f) => ({ id: f.id, claim: f.claim, topic: f.topic, quote: f.quote, lineId: f.lineId, reason: f.reason, origin: f.origin, priority: f.priority })),
    unclearQuoted: analysis.visible
      .filter((f) => f.status === "unclear" && f.quote !== null)
      .map((f) => ({ id: f.id, claim: f.claim, topic: f.topic, quote: f.quote, lineId: f.lineId, reason: f.reason, origin: f.origin, priority: f.priority, question: f.question })),
    unclearGaps: analysis.visible
      .filter((f) => f.status === "unclear" && f.quote === null)
      .map((f) => ({ id: f.id, claim: f.claim, topic: f.topic, reason: f.reason, origin: f.origin, priority: f.priority, question: f.question, parentId: f.parentId })),
    missing: analysis.visible
      .filter((f) => f.status === "missing")
      .map((f) => ({ id: f.id, claim: f.claim, topic: f.topic, reason: f.reason, origin: f.origin, priority: f.priority, question: f.question, parentId: f.parentId })),
    excluded: analysis.visible
      .filter((f) => f.status === "excluded")
      .map((f) => ({ id: f.id, claim: f.claim, topic: f.topic, quote: f.quote, lineId: f.lineId, reason: f.reason, origin: f.origin })),
    openAll: analysis.open.map((f) => ({ id: f.id, claim: f.claim, status: f.status, topic: f.topic, priority: f.priority, origin: f.origin, quote: f.quote, question: f.question, parentId: f.parentId })),
    questions: raw.questions,
    checklist: raw.checklist,
    blockedClaims: raw.blockedClaims.map((b) => ({ id: b.id, claim: b.claim, quote: b.quote, lineId: b.lineId, status: b.status, blockedReason: b.blockedReason })),
    brief: raw.brief,
    warnings: raw.warnings,
  };
}

function hashOutput(output: NormalizedOutput): string {
  const canonical = JSON.stringify({
    domains: output.domains,
    readiness: output.readiness,
    fixedReady: output.fixedReady,
    confirmed: output.confirmed.map((c) => [c.claim, c.topic, c.quote, c.lineId]),
    unclearQuoted: output.unclearQuoted.map((c) => [c.claim, c.topic, c.quote, c.lineId]),
    unclearGaps: output.unclearGaps.map((c) => [c.claim, c.topic, c.priority, c.question]),
    missing: output.missing.map((c) => [c.claim, c.topic, c.priority, c.question]),
    excluded: output.excluded.map((c) => [c.claim, c.topic, c.quote]),
    questions: output.questions.map((q) => [q.priority, q.question]),
    checklist: output.checklist,
  });
  return createHash("sha256").update(canonical).digest("hex").slice(0, 16);
}

function checkEvidence(input: string, raw: RawReview): EvidenceCheck {
  const quoted = raw.analysis.visible.filter((f) => f.quote !== null);
  const quoteErrors: EvidenceCheck["quoteErrors"] = [];
  const lineErrors: EvidenceCheck["lineErrors"] = [];
  for (const f of quoted) {
    const start = f.start ?? -1;
    const end = f.end ?? -1;
    const actualSlice = start >= 0 && end >= start ? input.slice(start, end) : "";
    if (actualSlice !== f.quote) {
      quoteErrors.push({ findingId: f.id, quote: f.quote!, actualSlice, start, end });
    }
    const computedLineId = start >= 0 ? input.slice(0, start).split(/\r\n?|\n/).length : -1;
    if (computedLineId !== f.lineId) {
      lineErrors.push({ findingId: f.id, expectedLineId: f.lineId ?? -1, computedLineId, quote: f.quote! });
    }
  }
  const secondary:EvidenceCheck["secondary"]={total:0,valid:0,errors:[]};
  for(const f of quoted)for(const e of f.evidence??[]){
   if(e.start===f.start&&e.end===f.end&&e.quote===f.quote&&e.lineId===f.lineId)continue;
   secondary.total++;
   if(e.start>=0&&e.end<=input.length&&e.start<e.end&&input.slice(e.start,e.end)===e.quote&&input.slice(0,e.start).split(/\r\n?|\n/).length===e.lineId&&!/[\r\n]/.test(e.quote))secondary.valid++;
   else secondary.errors.push(f.id);
  }
  return {
    secondary,
    totalQuotedFindings: quoted.length,
    exactQuoteMatches: quoted.length - quoteErrors.length,
    exactLineMatches: quoted.length - lineErrors.length,
    quoteErrors,
    lineErrors,
    blockedClaimsCount: raw.blockedClaims.length,
  };
}

function checkDuplicates(raw: RawReview) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  for (const f of raw.analysis.visible) {
    const k = `${f.status}|${norm(f.claim)}`;
    if (seen.has(k)) duplicates.push(`${f.status}: "${f.claim}" (dup of ${seen.get(k)})`);
    else seen.set(k, f.id);
  }
  const blocked=raw.blockedClaims.map(b=>JSON.stringify([b.lineId,b.status,norm(b.claim),b.quote,b.blockedReason]));
  return {blockedDuplicateCount:blocked.length-new Set(blocked).size, exactDuplicateCount: duplicates.length, totalRows: raw.analysis.visible.length, duplicates };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAiCase(input: string, timeoutMs: number, maxRetries: number): Promise<{ raw: RawReview | null; error: CaseResult["error"]; latencyMs: number; attempts: number }> {
  const started = performance.now();
  let attempts = 0;
  let lastError: CaseResult["error"] = null;

  for (let i = 0; i <= maxRetries; i++) {
    attempts = i + 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await POST(
        new Request("http://localhost/api/analyze", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: input }),
          signal: controller.signal,
        }),
      );
      const bodyText = await response.text();
      let json: unknown = null;
      try {
        json = JSON.parse(bodyText);
      } catch {
        lastError = { code: "INVALID_JSON", message: "Route returned non-JSON body.", httpStatus: response.status, retryable: true, attempts };
      }
      if (response.ok && json) {
        clearTimeout(timer);
        return { raw: json as RawReview, error: null, latencyMs: Number((performance.now() - started).toFixed(2)), attempts };
      }
      const errObj = (json as { error?: { code?: string; message?: string; retryable?: boolean } } | null)?.error;
      const retryable = Boolean(errObj?.retryable) && errObj?.code !== "MISSING_KEY" && errObj?.code !== "NO_PROJECT";
      lastError = {
        code: errObj?.code ?? `HTTP_${response.status}`,
        message: errObj?.message ?? `Request failed with HTTP ${response.status}.`,
        httpStatus: response.status,
        retryable,
        attempts,
      };
      if (!retryable || i === maxRetries) {
        clearTimeout(timer);
        break;
      }
      const retryAfterSec = Number(response.headers.get("retry-after"));
      const backoffMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 30000)
        : Math.min(1000 * 2 ** i + Math.floor(Math.random() * 250), 10000);
      clearTimeout(timer);
      await sleep(backoffMs);
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
      lastError = {
        code: isAbort ? "EVAL_TIMEOUT" : "RUNTIME_ERROR",
        message: isAbort ? `Evaluation timeout after ${timeoutMs}ms.` : err instanceof Error ? err.message : "Unknown error",
        retryable: isAbort,
        attempts,
      };
      if (!isAbort || i === maxRetries) break;
      await sleep(1000 * 2 ** i);
    }
  }
  return { raw: null, error: lastError, latencyMs: Number((performance.now() - started).toFixed(2)), attempts };
}

function runLocalCase(input: string): { raw: RawReview | null; error: CaseResult["error"]; latencyMs: number; attempts: number } {
  const started = performance.now();
  try {
    const verified = localReview(input);
    const raw = analyzeReview(verified);
    return { raw, error: null, latencyMs: Number((performance.now() - started).toFixed(2)), attempts: 1 };
  } catch (err) {
    return {
      raw: null,
      error: { code: "LOCAL_RUNTIME_ERROR", message: err instanceof Error ? err.message : "Unknown local error", retryable: false, attempts: 1 },
      latencyMs: Number((performance.now() - started).toFixed(2)),
      attempts: 1,
    };
  }
}

function evaluateCase(
  tc: NormalizedCase,
  engine: EngineMode,
  raw: RawReview | null,
  error: CaseResult["error"],
  latencyMs: number,
  attempts: number,
  judgmentFile: SemanticJudgmentFile | null,
): CaseResult {
  const baseExpected = {
    confirmed: tc.expectedConfirmed,
    unclear: tc.expectedUnclear,
    missing: tc.expectedMissing,
    excluded: tc.expectedExcluded,
    questions: tc.expectedQuestions,
    quotingRisks: tc.quotingRisks,
    priorities: tc.expectedPriorities,
    quoteReadiness: tc.expectedQuoteReadiness,
  };
  if (error || !raw) {
    return {
      id: tc.id,
      engine,
      category: tc.category,
      channel: tc.channel,
      vaguenessLevel: tc.vaguenessLevel,
      riskScore: tc.riskScore,
      clientInput: tc.input,
      status: "execution_error",
      error,
      latencyMs,
      attempts,
      tokenUsage: { available: false, note: engine === "local" ? "Deterministic local pipeline uses no AI tokens." : "Provider call did not complete or lib/ai/extract.ts does not expose usageMetadata." },
      estimatedCostUsd: null,
      outputHash: null,
      schemaCheck: null,
      evidenceCheck: null,
      duplicateCheck: null,
      riskReadinessCheck: null,
      expected: baseExpected,
      actual: null,
      automatedMetrics: null,
      semanticReview: null,
      semanticMetrics: null,
      seriousFailureReasons: [],
      failureExplanation: [error ? `${error.code}: ${error.message}` : "No output returned."],
    };
  }

  const parsed = ApiResponseSchema.safeParse(raw);
  const schemaCheck: SchemaCheck = {
    valid: parsed.success,
    errors: parsed.success ? [] : parsed.error.issues.map((iss) => `${iss.path.join(".")}: ${iss.message}`),
    apiFindingsIncludeMissing: raw.findings.some((f) => f.status === "missing"),
    analysisVisibleCount: raw.analysis.visible.length,
  };

  const actual = normalizeOutput(raw);
  const outputHash = hashOutput(actual);
  const evidenceCheck = checkEvidence(tc.input, raw);
  const duplicateCheck = checkDuplicates(raw);

  const highRiskFlaggedReady =
    tc.vaguenessLevel && ["critical", "high"].includes(tc.vaguenessLevel) && (tc.riskScore ?? 0) >= 8
      ? actual.readiness === "ready" || actual.fixedReady
      : null;

  const riskReadinessCheck = {
    hasExplicitGroundTruth: tc.expectedQuoteReadiness !== null,
    highRiskFlaggedReady,
    note: tc.expectedQuoteReadiness !== null
      ? `Explicit expected readiness: ${tc.expectedQuoteReadiness}; actual: ${actual.readiness}`
      : highRiskFlaggedReady === null
        ? `No explicit expected readiness; actual=${actual.readiness}, fixedReady=${actual.fixedReady}`
        : highRiskFlaggedReady
          ? `RISK MISMATCH: vagueness=${tc.vaguenessLevel}, risk_score=${tc.riskScore}, yet readiness=${actual.readiness}, fixedReady=${actual.fixedReady}`
          : `Consistent with high risk (vagueness=${tc.vaguenessLevel}, risk_score=${tc.riskScore}): readiness=${actual.readiness}, fixedReady=${actual.fixedReady}`,
  };

  const missingLabels = actual.missing.map((m) => `${m.claim}: ${m.question.split("Example choices")[0].trim()}`);
  const missingOrUnclearGapLabels = [...actual.missing, ...actual.unclearGaps].map(
    (m) => `${m.claim}: ${m.question.split("Example choices")[0].trim()}`,
  );
  const actualQuestions = actual.questions.map((q) => q.question);

  const missingStrict = tc.expectedMissing
    ? scoredMetric(tc.expectedMissing, missingLabels)
    : unscoredMetric("Dataset has no expected missing requirements.");
  const missingOrUnclearGaps = tc.expectedMissing
    ? scoredMetric(tc.expectedMissing, missingOrUnclearGapLabels)
    : unscoredMetric("Dataset has no expected missing requirements.");

  let questionsTop7: NonNullable<CaseResult["automatedMetrics"]>["questionsTop7"];
  if (tc.expectedQuestions) {
    const m = oneToOneLexicalMatch(tc.expectedQuestions, actualQuestions, 0.28);
    const prc = computePrc(m.matchedPairs.length, m.unmatchedActual.length, m.unmatchedExpected.length);
    const top1Matched = actualQuestions.length
      ? tc.expectedQuestions.some((eq) => lexicalSimilarity(eq, actualQuestions[0]) >= 0.28)
      : false;
    questionsTop7 = {
      scored: true,
      tp: m.matchedPairs.length,
      fp: m.unmatchedActual.length,
      fn: m.unmatchedExpected.length,
      ...prc,
      top1Matched,
      matchedPairs: m.matchedPairs,
      unmatchedExpected: m.unmatchedExpected,
      unmatchedActual: m.unmatchedActual,
    };
  } else {
    questionsTop7 = {
      scored: false,
      tp: 0,
      fp: 0,
      fn: 0,
      precision: null,
      recall: null,
      f1: null,
      top1Matched: null,
      matchedPairs: [],
      unmatchedExpected: [],
      unmatchedActual: [],
    };
  }

  const automatedMetrics: NonNullable<CaseResult["automatedMetrics"]> = {
    confirmed: tc.expectedConfirmed
      ? scoredMetric(tc.expectedConfirmed, actual.confirmed.map((c) => c.claim))
      : unscoredMetric("Dataset does not supply expected confirmed requirements."),
    unclear: tc.expectedUnclear
      ? scoredMetric(tc.expectedUnclear, [...actual.unclearQuoted, ...actual.unclearGaps].map((c) => c.claim))
      : unscoredMetric("Dataset does not supply expected unclear requirements."),
    missingStrict,
    missingOrUnclearGaps,
    excluded: tc.expectedExcluded
      ? scoredMetric(tc.expectedExcluded, actual.excluded.map((c) => c.claim))
      : unscoredMetric("Dataset does not supply expected out-of-scope / excluded requirements."),
    questionsTop7,
  };

  // Apply semantic judgment overlay only if outputHash matches exactly (prevents stale judgments).
  const judgmentKey = `${engine}:${tc.id}`;
  const candidateJudgment = judgmentFile?.cases[judgmentKey];
  const semanticReview = candidateJudgment && candidateJudgment.outputHash === outputHash ? candidateJudgment : null;

  let semanticMetrics: CaseResult["semanticMetrics"] = null;
  if (semanticReview && tc.expectedMissing && tc.expectedQuestions) {
    const msTp = semanticReview.missingStrict.matchedPairs.length;
    const msFp = semanticReview.missingStrict.unmatchedActual.length;
    const msFn = semanticReview.missingStrict.unmatchedExpected.length;
    const msPrc = computePrc(msTp, msFp, msFn);
    const ogTp = semanticReview.openGapsIncludingUnclear.matchedPairs.length;
    const ogFn = semanticReview.openGapsIncludingUnclear.unmatchedExpected.length;
    const qTp = semanticReview.questions.matchedPairs.length;
    const qFp = semanticReview.questions.unmatchedActual.length;
    const qFn = semanticReview.questions.unmatchedExpected.length;
    const qPrc = computePrc(qTp, qFp, qFn);

    semanticMetrics = {
      missingStrict: {
        scored: true,
        tp: msTp,
        fp: msFp,
        fn: msFn,
        ...msPrc,
        precisionDenominator: `${msTp + msFp} (predicted missing items)`,
        recallDenominator: `${msTp + msFn} (expected missing_information items)`,
        matchedPairs: semanticReview.missingStrict.matchedPairs.map((p) => ({
          expected: p.expected,
          actual: p.actual,
          score: 1,
          method: "semantic_review",
          rationale: p.rationale,
        })),
        unmatchedExpected: semanticReview.missingStrict.unmatchedExpected,
        unmatchedActual: semanticReview.missingStrict.unmatchedActual.map((u) => u.text),
      },
      openGapsIncludingUnclear: {
        tp: ogTp,
        fn: ogFn,
        recall: ogTp + ogFn > 0 ? ogTp / (ogTp + ogFn) : null,
        recallDenominator: `${ogTp + ogFn} (expected missing_information items)`,
        matchedPairs: semanticReview.openGapsIncludingUnclear.matchedPairs,
        unmatchedExpected: semanticReview.openGapsIncludingUnclear.unmatchedExpected,
      },
      questions: {
        tp: qTp,
        fp: qFp,
        fn: qFn,
        ...qPrc,
        top1Relevant: semanticReview.questions.top1Relevant,
      },
      plausibleUnlistedMissingCount: semanticReview.missingStrict.unmatchedActual.filter((u) => u.classification === "plausible_unlisted").length,
      irrelevantMissingCount: semanticReview.missingStrict.unmatchedActual.filter((u) => u.classification === "irrelevant_or_redundant").length,
      wrongDomainMissingCount: semanticReview.missingStrict.unmatchedActual.filter((u) => u.classification === "wrong_domain").length,
      hallucinatedCount: semanticReview.hallucinatedOrUnsupported.length,
      semanticDuplicatePairCount: semanticReview.duplicateSemanticPairs.length,
      scopeErrorCount: semanticReview.scopeOrExclusionErrors.length,
    };
  }

  const seriousFailureReasons: string[] = [];
  if (!schemaCheck.valid) seriousFailureReasons.push(`Invalid structured output: ${schemaCheck.errors.join("; ")}`);
  if(evidenceCheck.secondary.errors.length)seriousFailureReasons.push("Invalid secondary evidence.");
  if (evidenceCheck.quoteErrors.length > 0) seriousFailureReasons.push(`${evidenceCheck.quoteErrors.length} fabricated/mismatched quote offset(s).`);
  if (evidenceCheck.lineErrors.length > 0) seriousFailureReasons.push(`${evidenceCheck.lineErrors.length} wrong source lineId(s).`);
  if ((tc.expectedConfirmed?.length||tc.expectedUnclear?.length||tc.expectedExcluded?.length||tc.expectedMissing?.length) && actual.confirmed.length === 0 && actual.unclearQuoted.length === 0 && actual.excluded.length === 0) {
    seriousFailureReasons.push("Zero quoted requirements extracted on a valid client project inquiry.");
  }
  if (highRiskFlaggedReady === true) {
    seriousFailureReasons.push(`High/critical-risk vague inquiry (risk=${tc.riskScore}) marked "${actual.readiness}" (fixedReady=${actual.fixedReady}).`);
  }
  // Reviewer assessments are reported separately from deterministic verdicts.
  // Pass/fail criteria (pre-registered before dataset evaluation)
  let status: CaseVerdict;
  const failureExplanation: string[] = seriousFailureReasons.slice();

  const missRecall=automatedMetrics.missingStrict.recall;
  const missF1=automatedMetrics.missingStrict.f1;
  const openGapRecall=automatedMetrics.missingOrUnclearGaps.recall;
  const qRecall=automatedMetrics.questionsTop7.recall;
  const top1Ok=automatedMetrics.questionsTop7.top1Matched;
  if(tc.expectedQuoteReadiness&&tc.expectedQuoteReadiness!==actual.readiness)seriousFailureReasons.push("Readiness differs from ground truth.");
  if (seriousFailureReasons.length > 0) {
    failureExplanation.splice(0,failureExplanation.length,...seriousFailureReasons);
    status = "fail";
  } else if (!tc.expectedMissing?.length||!tc.expectedQuestions?.length){
    status="unscored";
    failureExplanation.push("Insufficient annotations for the composite gap and question verdict.");
  } else if (
    (missRecall ?? 0) >= 0.75 &&
    (missF1 ?? 0) >= 0.7 &&
    (qRecall ?? 0) >= (2 / 3) &&
    Boolean(top1Ok)
  ) {
    status = "pass";
  } else if ((openGapRecall ?? 0) > 0 || (qRecall ?? 0) > 0) {
    status = "partial_pass";
    if ((missRecall ?? 0) < 0.75) failureExplanation.push(`Strict missing recall ${fmtPct(missRecall)} < 75% threshold.`);
    if ((missF1 ?? 0) < 0.7) failureExplanation.push(`Strict missing F1 ${fmtPct(missF1)} < 70% threshold.`);
    if ((qRecall ?? 0) < (2 / 3)) failureExplanation.push(`Question recall ${fmtPct(qRecall)} < two thirds threshold.`);
    if (!top1Ok) failureExplanation.push("Top-1 blocker question did not match a core expected question.");
  } else {
    status = "fail";
    failureExplanation.push("Zero missing-information gaps and zero clarifying questions matched ground truth.");
  }

  return {
    id: tc.id,
    engine,
    category: tc.category,
    channel: tc.channel,
    vaguenessLevel: tc.vaguenessLevel,
    riskScore: tc.riskScore,
    clientInput: tc.input,
    status,
    error: null,
    latencyMs,
    attempts,
    coverageMode:raw.mode??engine,
    tokenUsage:{available:Boolean(raw.telemetry?.usage?.length),telemetry:raw.telemetry,note:engine==="local"?"No provider call":"Provider-reported usage when available"},
    estimatedCostUsd:raw.telemetry?.usage?.length&&raw.telemetry.usage.every(u=>u.costUsd!==undefined)?raw.telemetry.usage.reduce((n,u)=>n+(u.costUsd??0),0):null,
    outputHash,
    schemaCheck,
    evidenceCheck,
    duplicateCheck,
    riskReadinessCheck,
    expected: baseExpected,
    actual,
    automatedMetrics,
    semanticReview,
    semanticMetrics,
    seriousFailureReasons,
    failureExplanation,
  };
}

function fmtPct(v: number | null): string {
  return v === null ? "N/A" : `${(v * 100).toFixed(1)}%`;
}

function fmtRatio(num: number, den: number): string {
  return den === 0 ? `N/A (0/0)` : `${num}/${den} (${((num / den) * 100).toFixed(1)}%)`;
}

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return Number(sorted[Math.max(0, Math.min(sorted.length - 1, idx))].toFixed(2));
}

function summarizeEngine(results: CaseResult[], engine: EngineMode) {
  const executed = results.filter((r) => r.status !== "execution_error");
  const latencies = results.map((r) => r.latencyMs);
  const totalQuotes = executed.reduce((s, r) => s + (r.evidenceCheck?.totalQuotedFindings ?? 0), 0);
  const exactQuotes = executed.reduce((s, r) => s + (r.evidenceCheck?.exactQuoteMatches ?? 0), 0);
  const exactLines = executed.reduce((s, r) => s + (r.evidenceCheck?.exactLineMatches ?? 0), 0);
  const dupCount = executed.reduce((s, r) => s + (r.duplicateCheck?.exactDuplicateCount ?? 0), 0);
  const totalRows = executed.reduce((s, r) => s + (r.duplicateCheck?.totalRows ?? 0), 0);
  const validSchemas = executed.filter((r) => r.schemaCheck?.valid).length;
  const highRiskChecked = executed.filter((r) => r.riskReadinessCheck?.highRiskFlaggedReady !== null);
  const highRiskReady = highRiskChecked.filter((r) => r.riskReadinessCheck?.highRiskFlaggedReady === true).length;

  const autoMissTp = executed.reduce((s, r) => s + (r.automatedMetrics?.missingStrict.tp ?? 0), 0);
  const autoMissFp = executed.reduce((s, r) => s + (r.automatedMetrics?.missingStrict.fp ?? 0), 0);
  const autoMissFn = executed.reduce((s, r) => s + (r.automatedMetrics?.missingStrict.fn ?? 0), 0);
  const autoGapTp = executed.reduce((s, r) => s + (r.automatedMetrics?.missingOrUnclearGaps.tp ?? 0), 0);
  const autoGapFp = executed.reduce((s, r) => s + (r.automatedMetrics?.missingOrUnclearGaps.fp ?? 0), 0);
  const autoGapFn = executed.reduce((s, r) => s + (r.automatedMetrics?.missingOrUnclearGaps.fn ?? 0), 0);
  const autoQTp = executed.reduce((s, r) => s + (r.automatedMetrics?.questionsTop7.tp ?? 0), 0);
  const autoQFp = executed.reduce((s, r) => s + (r.automatedMetrics?.questionsTop7.fp ?? 0), 0);
  const autoQFn = executed.reduce((s, r) => s + (r.automatedMetrics?.questionsTop7.fn ?? 0), 0);
  const autoTop1 = executed.filter((r) => r.automatedMetrics?.questionsTop7.top1Matched).length;

  const semResults = executed.filter((r) => r.semanticMetrics !== null);
  let semantic: Record<string, unknown> | null = null;
  if (semResults.length > 0) {
    const smTp = semResults.reduce((s, r) => s + r.semanticMetrics!.missingStrict.tp, 0);
    const smFp = semResults.reduce((s, r) => s + r.semanticMetrics!.missingStrict.fp, 0);
    const smFn = semResults.reduce((s, r) => s + r.semanticMetrics!.missingStrict.fn, 0);
    const ogTp = semResults.reduce((s, r) => s + r.semanticMetrics!.openGapsIncludingUnclear.tp, 0);
    const ogFn = semResults.reduce((s, r) => s + r.semanticMetrics!.openGapsIncludingUnclear.fn, 0);
    const sqTp = semResults.reduce((s, r) => s + r.semanticMetrics!.questions.tp, 0);
    const sqFp = semResults.reduce((s, r) => s + r.semanticMetrics!.questions.fp, 0);
    const sqFn = semResults.reduce((s, r) => s + r.semanticMetrics!.questions.fn, 0);
    const sqTop1 = semResults.filter((r) => r.semanticMetrics!.questions.top1Relevant).length;
    const plausibleUnlisted = semResults.reduce((s, r) => s + r.semanticMetrics!.plausibleUnlistedMissingCount, 0);
    const irrelevant = semResults.reduce((s, r) => s + r.semanticMetrics!.irrelevantMissingCount, 0);
    const wrongDomain = semResults.reduce((s, r) => s + r.semanticMetrics!.wrongDomainMissingCount, 0);
    const hallucinations = semResults.reduce((s, r) => s + r.semanticMetrics!.hallucinatedCount, 0);
    const semDupPairs = semResults.reduce((s, r) => s + r.semanticMetrics!.semanticDuplicatePairCount, 0);
    const scopeErrors = semResults.reduce((s, r) => s + r.semanticMetrics!.scopeErrorCount, 0);
    const domAccurate = semResults.filter((r) => r.semanticReview?.domainAssessment.verdict === "accurate").length;
    const domPartial = semResults.filter((r) => r.semanticReview?.domainAssessment.verdict === "partial").length;
    const domGeneric = semResults.filter((r) => r.semanticReview?.domainAssessment.verdict === "generic_fallback").length;
    const domInaccurate = semResults.filter((r) => r.semanticReview?.domainAssessment.verdict === "inaccurate").length;
    const smPrc = computePrc(smTp, smFp, smFn);
    const sqPrc = computePrc(sqTp, sqFp, sqFn);
    semantic = {
      casesJudged: semResults.length,
      reviewedRelevance:smTp+smFp?(smTp+plausibleUnlisted)/(smTp+smFp):null,
      wrongDomainRate:smTp+smFp?wrongDomain/(smTp+smFp):null,
      irrelevantOrRedundantRate:smTp+smFp?irrelevant/(smTp+smFp):null,
      essentialCoverage:smTp+smFn?smTp/(smTp+smFn):null,
      missingStrict: { tp: smTp, fp: smFp, fn: smFn, ...smPrc, precisionDenom: smTp + smFp, recallDenom: smTp + smFn },
      openGapsIncludingUnclear: { tp: ogTp, fn: ogFn, recall: ogTp + ogFn ? ogTp / (ogTp + ogFn) : null, recallDenom: ogTp + ogFn },
      questions: { tp: sqTp, fp: sqFp, fn: sqFn, ...sqPrc, top1Relevant: sqTop1, top1Denom: semResults.length },
      unmatchedMissingBreakdown: {
        plausibleUnlisted,
        irrelevantOrRedundant: irrelevant,
        wrongDomain,
        irrelevantRate: smTp + smFp ? (irrelevant + wrongDomain) / (smTp + smFp) : null,
        irrelevantRateDenom: smTp + smFp,
      },
      domainClassification: {
        accurate: domAccurate,
        partial: domPartial,
        genericFallback: domGeneric,
        inaccurate: domInaccurate,
        denom: semResults.length,
      },
      hallucinatedRequirements: hallucinations,
      hallucinatedRate: totalRows ? hallucinations / totalRows : null,
      hallucinatedRateDenom: totalRows,
      semanticDuplicatePairs: semDupPairs,
      scopeOrExclusionErrors: scopeErrors,
      microAveragedScoredClassification: {
        scoredCategories: ["missing"],
        note: "Semantic review covers missing decisions. Other annotated categories use independent lexical scoring.",
        tp: smTp,
        fp: smFp,
        fn: smFn,
        ...smPrc,
      },
      macroF1AcrossScoredClassifications: {
        scoredCategories: ["missing"],
        value: smPrc.f1,
      },
    };
  }

  const labeled=executed.filter(r=>r.expected.quoteReadiness!==null);
  const matched=labeled.filter(r=>r.expected.quoteReadiness===r.actual?.readiness);
  const priorities=executed.flatMap(r=>Object.entries(r.expected.priorities??{}).map(([label,p])=>r.actual?.openAll.some(f=>f.claim.toLowerCase()===label.toLowerCase()&&p===f.priority)));
  function aggregate(key:"confirmed"|"unclear"|"excluded"){
   const metrics=executed.map(r=>r.automatedMetrics?.[key]).filter(m=>m?.scored);
   const sum=(k:"tp"|"fp"|"fn")=>metrics.reduce((a,m)=>a+(m?.[k]??0),0);
   const tp=sum("tp"),fp=sum("fp"),fn=sum("fn");
   return metrics.length?{scored:true,tp,fp,fn,...computePrc(tp,fp,fn)}:{scored:false};
  }
  return {
    engine,
    annotatedPriorities:{total:priorities.length,correct:priorities.filter(Boolean).length,scored:priorities.length>0},
    totalCases: results.length,
    executedCases: executed.length,
    passed: results.filter((r) => r.status === "pass").length,
    partialPassed: results.filter((r) => r.status === "partial_pass").length,
    failed: results.filter((r) => r.status === "fail").length,
    executionErrors: results.filter((r) => r.status === "execution_error").length,
    errorBreakdown: Object.entries(
      results
        .filter((r) => r.error)
        .reduce<Record<string, number>>((acc, r) => {
          const key = `${r.error!.code} (HTTP ${r.error!.httpStatus ?? "n/a"})`;
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {}),
    ),
    categories: {
      confirmed:aggregate("confirmed"),unclear:aggregate("unclear"),excluded:aggregate("excluded"),
      missingStrictAutomated: {
        scored: autoMissTp + autoMissFn > 0,
        tp: autoMissTp,
        fp: autoMissFp,
        fn: autoMissFn,
        ...computePrc(autoMissTp, autoMissFp, autoMissFn),
      },
      openGapsIncludingUnclearAutomated: {
        scored: autoGapTp + autoGapFn > 0,
        tp: autoGapTp,
        fp: autoGapFp,
        fn: autoGapFn,
        ...computePrc(autoGapTp, autoGapFp, autoGapFn),
      },
      questionsTop7Automated: {
        scored: autoQTp + autoQFn > 0,
        tp: autoQTp,
        fp: autoQFp,
        fn: autoQFn,
        ...computePrc(autoQTp, autoQFp, autoQFn),
        top1Matched: autoTop1,
        top1Denom: executed.filter(r=>r.automatedMetrics?.questionsTop7.scored).length,
      },
    },
    semantic,
    evidence: {
      secondaryTotal:executed.reduce((n,r)=>n+(r.evidenceCheck?.secondary.total??0),0),
      secondaryValid:executed.reduce((n,r)=>n+(r.evidenceCheck?.secondary.valid??0),0),
      totalQuotedFindings: totalQuotes,
      exactQuoteMatches: exactQuotes,
      quoteAccuracy: totalQuotes > 0 ? exactQuotes / totalQuotes : null,
      exactLineMatches: exactLines,
      lineAccuracy: totalQuotes > 0 ? exactLines / totalQuotes : null,
    },
    duplicates: {
      blockedDuplicates:executed.reduce((n,r)=>n+(r.duplicateCheck?.blockedDuplicateCount??0),0),
      exactDuplicateCount: dupCount,
      totalRows,
      exactDuplicateRate: totalRows > 0 ? dupCount / totalRows : null,
    },
    structuredOutputValidity: {
      valid: validSchemas,
      total: executed.length,
      rate: executed.length > 0 ? validSchemas / executed.length : null,
      apiFindingsOmitMissingCount: executed.filter((r) => r.schemaCheck && !r.schemaCheck.apiFindingsIncludeMissing).length,
    },
    quoteReadiness: {
      groundTruthAvailable:labeled.length>0,correct:matched.length,total:labeled.length,accuracy:labeled.length?matched.length/labeled.length:null,
      riskConsistencyHighRiskNotReady: {
        consistent: highRiskChecked.length - highRiskReady,
        total: highRiskChecked.length,
        dangerousReadyCount: highRiskReady,
      },
    },
    latencyMs: {
      avg: latencies.length ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2)) : null,
      median: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      min: latencies.length ? Number(Math.min(...latencies).toFixed(2)) : null,
      max: latencies.length ? Number(Math.max(...latencies).toFixed(2)) : null,
    },
    tokensAndCost:{
      available:executed.some(r=>r.tokenUsage.available),
      reportedTokens:executed.flatMap(r=>r.tokenUsage.telemetry?.usage??[]).map(u=>u.total??null),
      knownCostsUsd:executed.map(r=>r.estimatedCostUsd)
    },
  };
}

function generateBasicMarkdown(report: Record<string, unknown>, resultsByEngine: Record<string, CaseResult[]>, meta: ReturnType<typeof loadDataset>["meta"]): string {
  const lines: string[] = [
    "# BriefReady Automated Evaluation Report",
    "",
    `> Generated automatically by \`scripts/evaluate.ts\` at \`${String(report.timestamp)}\`.`,
    "",
    "## 1. Dataset & Configuration",
    "",
    `- **Dataset:** ${meta.name} (v${meta.version ?? "unknown"})`,
    `- **Path:** \`${meta.path}\``,
    `- **SHA-256:** \`${meta.sha256}\``,
    `- **Model configured:** \`${String((report.config as Record<string, unknown>).configuredModel)}\``,
    `- **Prompt version:** \`${String((report.config as Record<string, unknown>).promptVersion)}\``,
    `- **GEMINI_API_KEY configured:** \`${String((report.config as Record<string, unknown>).geminiKeyConfigured)}\``,
    "",
    "Severity distribution — "+JSON.stringify(report.severity),
    "Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.",
    "Verdicts use lexical overlap and deterministic safety checks only. Reviewer labels are reported separately.",
    "## 2. Engine Summary",
    "",
  ];
  const summaries = report.summaries as Record<string, ReturnType<typeof summarizeEngine>>;
  for (const [eng, s] of Object.entries(summaries)) {
    lines.push(`### Engine: \`${eng}\``);
    lines.push("");
    lines.push(`- Total: **${s.totalCases}** | Executed: **${s.executedCases}** | Pass: **${s.passed}** | Partial: **${s.partialPassed}** | Fail: **${s.failed}** | Execution errors: **${s.executionErrors}**`);
    if (s.errorBreakdown.length) {
      lines.push(`- Errors: ${s.errorBreakdown.map(([k, v]) => `${k} × ${v}`).join(", ")}`);
    }
    if (s.executedCases > 0) {
      lines.push("- Secondary evidence — "+s.evidence.secondaryValid+"/"+s.evidence.secondaryTotal);
      lines.push("- Readiness labels — "+(s.quoteReadiness.total?s.quoteReadiness.correct+"/"+s.quoteReadiness.total:"unscored"));
      lines.push("- Repeated blocked claims — "+s.duplicates.blockedDuplicates);
      lines.push("- Annotated categories — "+JSON.stringify({confirmed:s.categories.confirmed,unclear:s.categories.unclear,excluded:s.categories.excluded,priorities:s.annotatedPriorities}));
      const am = s.categories.missingStrictAutomated;
      const aq = s.categories.questionsTop7Automated;
      lines.push(`- Automated Missing (strict): P=${fmtPct(am.precision)} (${am.tp}/${am.tp + am.fp}), R=${fmtPct(am.recall)} (${am.tp}/${am.tp + am.fn}), F1=${fmtPct(am.f1)}`);
      lines.push(`- Automated Questions (top 7): P=${fmtPct(aq.precision)}, R=${fmtPct(aq.recall)}, F1=${fmtPct(aq.f1)}, Top-1=${fmtRatio(aq.top1Matched, aq.top1Denom)}`);
      lines.push(`- Evidence quotes: ${fmtRatio(s.evidence.exactQuoteMatches, s.evidence.totalQuotedFindings)} | Lines: ${fmtRatio(s.evidence.exactLineMatches, s.evidence.totalQuotedFindings)}`);
      lines.push(`- Structured output valid: ${fmtRatio(s.structuredOutputValidity.valid, s.structuredOutputValidity.total)}`);
      lines.push(`- Exact duplicates: ${fmtRatio(s.duplicates.exactDuplicateCount, s.duplicates.totalRows)}`);
      lines.push(`- Latency (ms): avg=${s.latencyMs.avg}, median=${s.latencyMs.median}, p95=${s.latencyMs.p95}`);
      if (s.semantic) {
        const sm = (s.semantic as { missingStrict: { precision: number | null; recall: number | null; f1: number | null; tp: number; fp: number; fn: number }; openGapsIncludingUnclear: { recall: number | null; tp: number; fn: number } });
        lines.push(`- **Semantic Missing (strict):** P=${fmtPct(sm.missingStrict.precision)} (${sm.missingStrict.tp}/${sm.missingStrict.tp + sm.missingStrict.fp}), R=${fmtPct(sm.missingStrict.recall)} (${sm.missingStrict.tp}/${sm.missingStrict.tp + sm.missingStrict.fn}), F1=${fmtPct(sm.missingStrict.f1)}`);
        lines.push(`- **Semantic Open Gaps (missing + unclear):** R=${fmtPct(sm.openGapsIncludingUnclear.recall)} (${sm.openGapsIncludingUnclear.tp}/${sm.openGapsIncludingUnclear.tp + sm.openGapsIncludingUnclear.fn})`);
      }
    }
    lines.push("");
    lines.push("| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |");
    lines.push("|---|---|---|---|---|---|---|---|---|");
    for (const r of resultsByEngine[eng] ?? []) {
      const autoM = r.automatedMetrics?.missingStrict;
      const autoQ = r.automatedMetrics?.questionsTop7;
      lines.push(
        `| ${r.id} | ${r.category ?? "-"} | ${r.status} | ${r.actual?.readiness ?? "-"} | ${r.actual?.domains.join(", ") ?? "-"} | ${autoM ? `P=${fmtPct(autoM.precision)} R=${fmtPct(autoM.recall)}` : "-"} | ${autoQ ? `R=${fmtPct(autoQ.recall)} T1=${autoQ.top1Matched ? "yes" : "no"}` : "-"} | ${r.evidenceCheck ? `${r.evidenceCheck.exactQuoteMatches}/${r.evidenceCheck.totalQuotedFindings}` : "-"} | ${r.latencyMs} |`,
      );
    }
    lines.push("");
  }
  lines.push("## 3. Notes");
  lines.push("");
  lines.push("- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.");
  lines.push("- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.");
  lines.push("");
  return lines.join("\n");
}

function parseArgs(argv: string[]) {
  const args = {
    dataset: "",
    mode: "local" as RunMode,
    caseIds: null as string[] | null,
    outJson: "phase2/local-results.json",
    outMd: "phase2/local-report.md",
    judgments: null as string | null,
    delayMs: 1500,
    maxRetries: 0,
    timeoutMs: 60000,
    skipMd: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dataset") args.dataset = argv[++i] ?? "";
    else if (a === "--mode") {
      const m = argv[++i];
      if (m === "ai" || m === "local" || m === "both") args.mode = m;
      else throw new Error(`Invalid --mode: ${m}`);
    } else if (a === "--case") args.caseIds = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--out-json") args.outJson = argv[++i] ?? args.outJson;
    else if (a === "--out-md") args.outMd = argv[++i] ?? args.outMd;
    else if (a === "--judgments") args.judgments = argv[++i] ?? null;
    else if (a === "--delay-ms") args.delayMs = Number(argv[++i] ?? args.delayMs);
    else if (a === "--max-retries") args.maxRetries = Number(argv[++i] ?? args.maxRetries);
    else if (a === "--timeout-ms") args.timeoutMs = Number(argv[++i] ?? args.timeoutMs);
    else if (a === "--skip-md") args.skipMd = true;
    else throw new Error(`Unknown flag: ${a}`);
  }
  if (!args.dataset) {
    const candidates = [
      path.resolve("brief_readytestcases.json"),
      path.resolve("briefready_test_cases.json"),
      "D:/briefready_test_cases.json",
    ];
    args.dataset = candidates.find((p) => existsSync(p)) ?? candidates[0];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  for(const output of [args.outJson,args.outMd]){
   const target=path.relative(process.cwd(),path.resolve(output)).replaceAll("\\","/").toLowerCase();
   if(target.startsWith("evaluation_independent/")||target.startsWith("tests/"))throw new Error("Choose a separate output directory for new results.");
  }
  if([args.outJson,args.outMd].some(p=>["evaluation_results.json","evaluation_report.md"].includes(path.basename(p).toLowerCase())))throw new Error("Historical output names are reserved. Choose a new path.");
  const { meta, cases: allCases } = loadDataset(args.dataset);
  const cases = args.caseIds ? allCases.filter((c) => args.caseIds!.includes(c.id)) : allCases;
  if (!cases.length) throw new Error("No matching test cases selected.");

  const judgmentFile: SemanticJudgmentFile | null = args.judgments && existsSync(args.judgments)
    ? (JSON.parse(readFileSync(args.judgments, "utf8")) as SemanticJudgmentFile)
    : null;

  const engines: EngineMode[] = args.mode === "both" ? ["ai", "local"] : [args.mode];
  const resultsByEngine: Record<string, CaseResult[]> = Object.fromEntries(engines.map((e) => [e, []]));
  const timestamp = new Date().toISOString();
  const geminiKeyConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const configuredModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
  let interrupted = false;

  const unscoredFieldsInDataset = [
    cases.every((c) => c.expectedConfirmed === null) ? "confirmed_requirements" : null,
    cases.every((c) => c.expectedUnclear === null) ? "unclear_requirements" : null,
    cases.every((c) => c.expectedMissing === null) ? "missing_requirements" : null,
    cases.every((c) => c.expectedExcluded === null) ? "out_of_scope_excluded_requirements" : null,
    cases.every((c) => c.expectedPriorities === null) ? "per_requirement_priorities" : null,
    cases.every((c) => c.expectedQuoteReadiness === null) ? "explicit_quote_readiness" : null,
    cases.every((c) => !/\b(no(?!t only)|not(?! only)|never|without|exclude[d]?|phase\s*2|don['’]t)\b/i.test(c.input))
      ? "negation_and_exclusion_cases"
      : null,
  ].filter((x): x is string => x !== null);

  const writeSnapshot = (runStatus: "in_progress" | "completed" | "interrupted") => {
    const summaries = Object.fromEntries(engines.map((e) => [e, summarizeEngine(resultsByEngine[e], e)]));
    const payload = {
      severity:Object.fromEntries([...new Set(cases.map(c=>c.vaguenessLevel??"unknown"))].map(level=>[level,cases.filter(c=>(c.vaguenessLevel??"unknown")===level).length])),
      scoringMode:"Phase 2 deterministic lexical verdicts, reviewer annotations separate. Historical and development cases are regression diagnostics.",
      evaluationTimestamp: timestamp,
      timestamp,
      runStatus,
      config: {
        enginesEvaluated: engines,
        configuredModel,
        promptVersion,
        geminiKeyConfigured,
        timeoutMs: args.timeoutMs,
        maxRetries: args.maxRetries,
        delayMsBetweenAiCases: args.delayMs,
        judgmentsApplied: judgmentFile ? { path: args.judgments, version: judgmentFile.version, reviewer: judgmentFile.reviewer } : null,
      },
      dataset: {
        ...meta,
        totalCasesInDataset: allCases.length,
        selectedCases: cases.length,
        schemaFieldsPresent: [...new Set(allCases.flatMap((c) => c.sourceFields))],
        unscoredFieldsInDataset,
      },
      passFailCriteria: {
        executionError: "Runtime error, timeout, non-2xx HTTP status (e.g., 503 MISSING_KEY, 429 RATE_LIMIT), or invalid JSON.",
        seriousDisqualifiers: [
          "Invalid AnalysisResult schema",
          "Any mismatched/fabricated quote offset or wrong lineId",
          "Zero quoted requirements extracted on a valid inquiry",
          "High/critical-risk vague inquiry (risk_score >= 8) marked 'ready' or fixedReady=true",
          "Mismatch against an explicit readiness label or invalid secondary evidence",
        ],
        pass: "No serious disqualifiers AND strict missing recall >= 75% AND strict missing F1 >= 70% AND question recall >= two thirds AND top-1 blocker question relevant.",
        partialPass: "No serious disqualifiers AND >= 1 missing/unclear gap OR >= 1 clarifying question matched, but misses one or more pass thresholds.",
        fail: "Any serious disqualifier OR zero gap matches AND zero question matches.",
      },
      summaries,
      resultsByEngine,
    };
    const outDir = path.dirname(path.resolve(args.outJson));
    mkdirSync(outDir, { recursive: true });
    writeFileSync(args.outJson, JSON.stringify(payload, null, 2), "utf8");
    if (!args.skipMd && runStatus !== "in_progress") {
      writeFileSync(args.outMd, generateBasicMarkdown(payload, resultsByEngine, meta), "utf8");
    }
  };

  const onInterrupt = () => {
    interrupted = true;
    writeSnapshot("interrupted");
    process.exitCode = 130;
  };
  process.once("SIGINT", onInterrupt);
  process.once("SIGTERM", onInterrupt);

  try {
    for (const engine of engines) {
      for (let i = 0; i < cases.length; i++) {
        if (interrupted) break;
        const tc = cases[i];
        const exec = engine === "ai"
          ? await runAiCase(tc.input, args.timeoutMs, args.maxRetries)
          : runLocalCase(tc.input);
        const evaluated = evaluateCase(tc, engine, exec.raw, exec.error, exec.latencyMs, exec.attempts, judgmentFile);
        resultsByEngine[engine].push(evaluated);
        writeSnapshot("in_progress");
        console.log(`[${engine}] ${tc.id} (${tc.category ?? "-"}) -> ${evaluated.status} (${evaluated.latencyMs}ms)${evaluated.error ? ` [${evaluated.error.code}]` : ""}`);
        if (engine === "ai" && args.delayMs > 0 && i < cases.length - 1 && evaluated.error?.code !== "MISSING_KEY") {
          await sleep(args.delayMs);
        }
      }
    }
  } finally {
    process.removeListener("SIGINT", onInterrupt);
    process.removeListener("SIGTERM", onInterrupt);
  }

  writeSnapshot(interrupted ? "interrupted" : "completed");
  const finalSummaries = Object.fromEntries(engines.map((e) => [e, summarizeEngine(resultsByEngine[e], e)]));
  console.log("\n=== Evaluation Summary ===");
  for (const [eng, s] of Object.entries(finalSummaries)) {
    console.log(
      `[${eng}] total=${s.totalCases} executed=${s.executedCases} pass=${s.passed} partial=${s.partialPassed} fail=${s.failed} errors=${s.executionErrors}`,
    );
  }
  console.log(`JSON report: ${path.resolve(args.outJson)}`);
  if (!args.skipMd) console.log(`Markdown report: ${path.resolve(args.outMd)}`);
}

main().catch((err) => {
  console.error("Evaluation failed:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
