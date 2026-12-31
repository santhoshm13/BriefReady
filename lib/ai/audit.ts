import type { AnalysisResult, VerifiedFinding } from "../contracts";

// The source audit never counts generated gaps, user replies, or dashboard
// warnings as extractions. A blocked claim can still have a matching quote.
export function auditEvidence(source: string, result: AnalysisResult) {
  const lines = [...source.matchAll(/([^\r\n]*)(?:\r\n|\r|\n|$)/g)];
  const passed = result.findings.filter((f): f is VerifiedFinding => f.status !== "missing");
  const rows = [...result.blockedClaims, ...passed].map((item) => {
    const line = lines[item.lineId - 1];
    const located = "start" in item && line && item.start >= line.index &&
      item.end <= line.index + line[1].length && source.slice(item.start,item.end) === item.quote
      ? item.start - line.index : undefined;
    const offset = located ?? line?.[1].indexOf(item.quote) ?? -1;
    const match = !!line && item.quote.length > 0 && offset >= 0;
    const blockedReason = "blockedReason" in item ? item.blockedReason : null;
    const unique = match && (located !== undefined || line[1].lastIndexOf(item.quote) === offset);
    const start = line && unique ? line.index + offset : -1;
    const evidence: VerifiedFinding | null =
      start < 0 ? null : { ...item, start, end: start + item.quote.length };
    return { item, evidence, match, blockedReason };
  });
  return {
    rows,
    total: rows.length,
    matched: rows.filter((r) => r.match).length,
    blocked: result.blockedClaims.length,
    passed: passed.length,
  };
}
