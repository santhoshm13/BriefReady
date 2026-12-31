import type { VerifiedFinding } from "../contracts";
import { canonical } from "./intent";
import { segment, listItems } from "./segments";

const names =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );
const number = "(?:\\d+(?:,\\d{3})*(?:\\.\\d+)?|" + names.join("|") + ")";
const value = (s: string) =>
  names.includes(s.toLowerCase())
    ? names.indexOf(s.toLowerCase())
    : Number(s.replaceAll(",", ""));
const units =
  "revision rounds?|revisions?|pages?|screens?|videos?|images?|photos?|posts?|minutes?|hours?|days?|weeks?|months?|seconds?|administrators?|users?|doctors?|products?|words?|articles?|slides?|flyers?|GB|MB|TB|DPI|px|%";
const amount = new RegExp(
  "(?<![\\w.])(?:(at least|at most|no more than|up to|about|around|roughly|approximately|exactly|minimum|maximum)\\s+)?([$₹£€]|USD |EUR |INR )?(" +
    number +
    ")(?:\\s*(?:to|[-–])\\s*(" +
    number +
    "))?(?:[ -]?(?:A\\d\\s+)?(?:printable\\s+)?(?:event\\s+)?(" +
    units +
    ")(?!\\w))?(?:\\s+(?:per |every |a |/)?(daily|weekly|monthly|yearly|day|week|month|year)\\b)?",
  "gi",
);
export function quantities(s: string) {
  return [...s.matchAll(amount)].flatMap((m) => {
    const [, bound = "", currency = "", a, b, u = "", freq = ""] = m;
    if (!currency && !u) return [];
    const n = value(a),
      limit = bound.toLowerCase();
    const min = /^at least|minimum/.test(limit),
      max = /up to|at most|no more|maximum/.test(limit);
    const unit =
      currency.trim() ||
      u.toLowerCase().replace(/s$/, "").replace("revision round", "revision");
    return [
      {
        raw: m[0],
        offset: m.index!,
        unit,
        lower: max ? null : n,
        upper: min ? null : b ? value(b) : n,
        approximate: /about|around|roughly|approximately/.test(limit),
        frequency:
          freq.toLowerCase().replace("daily", "day").replace(/ly$/, "") || null,
      },
    ];
  });
}
export function measurements(s: string) {
  return [
    ...s.matchAll(
      /\b(?:A[0-9]|[0-9]{2,5}\s*[×x]\s*[0-9]{2,5}|bleed|PDF|PNG|SVG|EPS)\b/gi,
    ),
  ].map((m) => m[0]);
}
const verbs =
  /\b(?:manage|take over|build|produce|deliver|install|create|design|redesign|repair|fix|review|audit|assess|translate|edit|write|document|photograph|migrate|configure|integrate|optimize|maintain|analy[sz]e|automate|test|train|consult|include|add|supply|supplies|provide|provides|moving off)\b/i;
export function frame(f: VerifiedFinding, line: string) {
  const at = f.offset ?? line.indexOf(f.quote);
  const clause =
    segment(line).find((s) => s.at <= at && at < s.at + s.quote.length)
      ?.quote || f.quote;
  const action = clause.match(verbs)?.[0]?.toLowerCase() ?? null;
  const actor =
    clause
      .match(
        /\b(i|we|client|you|freelancer|designer|owner)\s+(?:(?:will|shall|might|must|can) )?(?:supply|supplies|provide|provides|send|create|build|manage|deliver|deploy|maintain)\b/i,
      )?.[1]
      ?.toLowerCase() ?? null;
  const phase =
    f.phase === "superseded"
      ? "superseded"
      : f.phase === "future"
        ? "future"
        : (clause
            .match(/\bphase (?:one|two|three|\d+)\b/i)?.[0]
            ?.toLowerCase() ?? "current");
  const target =
    clause
      .match(
        /\b(public|admin|customer|desktop|mobile|raw|final|intro|outro|internal|external)\b/i,
      )?.[0]
      ?.toLowerCase() ?? null;
  const period =
    clause
      .match(
        /\b(?:january|february|march|april|may|june|july|august|september|october|november|december|q[1-4]|20\d\d)\b/i,
      )?.[0]
      ?.toLowerCase() ?? null;
  const role =
    f.status === "excluded"
      ? (f.phase ?? "exclusion")
      : f.intent === "commercial"
        ? "pricing"
        : f.intent === "context"
          ? "background"
          : f.intent === "preference"
            ? "preference"
            : f.phase === "conditional"
              ? "conditional"
              : f.status === "unclear"
                ? "clarification"
                : f.topic === "content" || f.topic === "roles"
                  ? actor === "you"
                    ? "freelancer responsibility"
                    : actor
                      ? "client responsibility"
                      : "responsibility"
                  : f.topic === "timeline"
                    ? "deadline"
                    : f.topic;
  const suppliedMaterials =
    f.topic === "content"
      ? listItems(
          f.quote.replace(
            /^.*?\b(?:supplies|supply|provide|provides|send|create|write)\s+/i,
            "",
          ),
        ).map((s) => s.quote)
      : [];
  return {
    actor,
    action,
    role,
    phase,
    target,
    period,
    suppliedMaterials,
    object: f.assessment?.object || f.claim,
    polarity: f.status === "excluded" ? "negative" : "positive",
    modality: f.status === "confirmed" ? "required" : (f.phase ?? f.status),
    temporal: f.topic === "timeline" ? f.quote : null,
    quantities: quantities(f.claim),
    specifications: measurements(f.quote),
    normalized: canonical(f.claim),
    verification: f.support ?? "literal",
    provider: f.id.startsWith("ai-") ? "model" : "local",
    evidence: { quote: f.quote, lineId: f.lineId, start: f.start, end: f.end },
  };
}
export type Frame = ReturnType<typeof frame>;
export function consolidate(input: VerifiedFinding[], text: string) {
  const lines = text.split(/\r\n?|\n/);
  const result: (VerifiedFinding & { statement: Frame })[] = [];
  const index = new Map<string, number>();
  for (const f of input) {
    const statement = frame(f, lines[f.lineId - 1] ?? f.quote);
    const q = statement.quantities[0];
    const bare =
      q &&
      statement.quantities.length === 1 &&
      canonical(f.claim) === canonical(q.raw);
    const identity = bare
      ? [q.unit, q.lower, q.upper, q.frequency, q.approximate]
      : statement.normalized;
    const key = JSON.stringify([
      identity,
      statement.target,
      statement.period,
      statement.actor,
      statement.phase,
      statement.modality,
      f.status,
      f.topic,
      bare &&
      (!statement.action || /include|add|deliver|build/.test(statement.action))
        ? null
        : statement.action,
    ]);
    const prior = index.get(key);
    if (prior !== undefined) {
      const old = result[prior];
      old.evidence = [
        ...new Map(
          [
            ...(old.evidence ?? [old.statement.evidence]),
            ...(f.evidence ?? [statement.evidence]),
          ].map((e) => [e.start + ":" + e.end, e]),
        ).values(),
      ];
      continue;
    }
    index.set(key, result.length);
    result.push({ ...f, statement });
  }
  const conflicts = new Set<string>();
  const groups = new Map<string, { id: string; low: number; high: number }[]>();
  for (const f of result) {
    const { actor, target, phase, quantities: qs } = f.statement;
    if (f.status !== "confirmed" || f.intent === "context" || qs.length !== 1)
      continue;
    const q = qs[0];
    if (q.approximate) continue;
    const key = JSON.stringify([
      target,
      f.statement.period,
      actor,
      phase,
      q.unit,
      q.frequency,
      f.topic,
    ]);
    const group = groups.get(key) ?? [];
    const low = q.lower ?? -Infinity,
      high = q.upper ?? Infinity;
    for (const prev of group)
      if (low > prev.high || high < prev.low) {
        conflicts.add(f.id);
        conflicts.add(prev.id);
      }
    group.push({ id: f.id, low, high });
    groups.set(key, group);
  }
  return { result, conflicts };
}
