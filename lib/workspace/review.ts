import type { AnalysisResult, Decision, Status, VerifiedFinding } from "../contracts";
import { buildReview, type Review } from "../rules/index.ts";

export const LIMIT = 5000;

// Source rows are immutable. Rebuild from them on every edit and when reopening
// a v1 draft, never from the displayed rows or generated questions.
export function replay(result: AnalysisResult, decisions: Decision[] = result.decisions) {
  const findings = result.findings.filter((f): f is VerifiedFinding => f.status !== "missing");
  const legacyIds = new Map(result.findings.filter(f => f.status === "missing" && f.id === "missing-" + f.topic)
    .map(f => [f.id, f.topic]));
  const review = buildReview({findings, blockedClaims:result.blockedClaims, partial:result.partial},
    decisions.map(d => ({...d, findingId:legacyIds.get(d.findingId) ?? d.findingId})), result.insights);
  if(result.secondPass) review.secondPass=result.secondPass;
  if (result.mode) review.mode = result.mode;
  if (result.partial) review.partial = true;
  if (result.telemetry) review.telemetry = result.telemetry;
  return review;
}

export function reviewRows(review: Review) {
  const conflicts = new Set(review.conflicts.map(c => c.findingId));
  const prompts = new Set([...review.questions, ...review.remainingQuestions].map(q=>q.findingId));
  const facts = new Map(review.dimensions.flatMap(d => [...d.agreed,...d.excluded]).map(f=>[f.id,f]));
  return review.findings.flatMap(item=>{
    const fact = facts.get(item.id);
    if (!fact && !prompts.has(item.id)) return [];
    const status: Status = fact?.status ?? (item.status === "missing" && item.id !== "schedule" && !conflicts.has(item.id) ? "missing" : "unclear");
    return [{...item, status, claim:fact?.text ?? item.claim, manual:fact?.origin === "user"}];
  });
}
