import { afterQuote, support } from "./support";
import { canonical, ignoreInstruction } from "../analysis/intent";
import type {
  VerifyFindings,
  Candidate,
  VerificationResult,
} from "../contracts";

const normalize = (s: string) =>
  s.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
const word = /[\p{L}\p{N}_]/u;
export const injection = ignoreInstruction;
const excluded =
  /\b(no(?!t only)|not(?! only)|never|without|exclude[d]?|omit|later|defer(?:red)?|phase\s*(?:two|2|ii)|next phase|don't|doesn't|won't|isn't|aren't|can't|cannot|unnecessary)\b/;
const tentative =
  /\b(maybe|might|possibly|optional|perhaps|consider|could|if possible|undecided|tbd)\b/;
const boundary =
  /[.!?;—\n]|\b(?:but|however|instead|yet we|and (?:include|add|we need|we want))\b/i;

function classify(
  item: Candidate,
  line: string,
  at: number,
): Candidate["status"] {
  if (item.status === "excluded" || item.phase === "superseded")
    return "excluded";
  const left = line.slice(0, at).split(boundary).pop() ?? "";
  const after = afterQuote(line, at, item.quote);
  const right = after.split(boundary)[0];
  const context = normalize(left + item.quote).replace(
    /\b(?:not (?:only|just)|no (?:more|less|later) than|without sacrificing|no existing)\b/g,
    "",
  );
  const tail = normalize(after.split(/[.!?;]/)[0]);
  if (
    /\b(?:not without|not (?:unnecessary|excluded)|don't (?:not|exclude)|not opposed to)\b/.test(
      context + " " + tail,
    )
  )
    return "unclear";
  if (
    /^[ ,—-]*(?:but |though )?(?:not (?:in |for |until |at |now|yet|required|needed)|only (?:in |after )|in a later |after launch|for phase (?:2|two)|later\b)/.test(
      tail,
    )
  )
    return "excluded";
  const suffix = normalize(right);
  const phrase=normalize(item.quote+" "+suffix.split(/[,;]|\b(?:and|aana|ana|but)\b|ஆனால்/)[0].split(/\b(?:venum|vendum)\b|வேண்டும்/i)[0]);
  if(/(?:வேண்டாம்|தேவையில்லை|\b(?:vendam|vendaam|thevai illa|thevai illai)\b)/i.test(phrase))
    return "excluded";
  if (/^(?:,\s*)?(?:but )?not (?:without|unnecessary)/.test(tail))
    return "unclear";
  if (
    excluded.test(context) ||
    /^(?:[,:-]\s*)?(?:(?:is|are|will be|for|in|can come|can wait until)\s+)*(?:not (?:needed|required|now|in phase|yet)|no longer|later\b|excluded\b|deferred\b|phase\s*(?:two|2|ii)\b|next phase\b|isn't\b|aren't\b)/.test(
      suffix,
    )
  )
    return "excluded";
  if (
    item.status === "confirmed" &&
    (tentative.test(context) ||
      /\b(if|unless|prefer|ideally|would consider|may(?! \d)|potentially)\b/.test(
        context,
      ) ||
      /^(?:if|unless|when possible)\b/.test(suffix) ||
      /^(?:is |are )?(?:optional|maybe|undecided)\b/.test(suffix))
  )
    return "unclear";
  return item.status;
}

// Bind numbers to their units and dates. Never borrow a number from another line.
function unsupported(item: Candidate) {
  const clean = (s: string) =>
    normalize(s)
      .replace(/(\d),(?=\d{3}\b)/g, "$1")
      .replace(/[- ]+(?=pages?\b)/g, " ");
  const claim = clean(item.claim),
    quote = clean(item.quote);
  if (/\bpages?\b/.test(claim) && !/\bpages?\b/.test(quote))
    return "No page count supplied";
  const facts =
    /(?:[$€£₹]\s*)?\d+(?:[.,:/-]\d+)*(?:%|\s*(?:pages?|days?|weeks?|months?|years?|hours?|revisions?|screens?|percent|usd|inr|k|million)\b)?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|hundred|thousand|million)(?: (?:pages?|days?|weeks?|months?|screens?|revisions?))?\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|usd|inr|eur)\b/g;
  const evidence: string[] = quote.match(facts) ?? [];
  let cursor = 0;
  for (const fact of claim.match(facts) ?? []) {
    const index = evidence.indexOf(fact, cursor);
    if (index < 0) return "Unsupported value or unit: " + fact;
    cursor = index + 1;
  }
  if (item.status === "confirmed") {
    const terms = claim.match(/[\p{L}\p{N}]+/gu) ?? [];
    const source = new Set(quote.match(/[\p{L}\p{N}]+/gu));
    const extra = terms.find(
      (t) =>
        !source.has(t) &&
        !/^(a|an|the|and|for|with|to|build|create|add|include|implement|provide|requested|feature|budget|deadline|launch)$/.test(
          t,
        ),
    );
    if (extra) return "Claim adds wording absent from the quote: " + extra;
  }
}

export const verifyFindings: VerifyFindings = (text, candidates) => {
  const result: VerificationResult = { findings: [], blockedClaims: [] };
  const starts = [0];
  for (const m of text.matchAll(/\r\n?|\n/g))
    starts.push(m.index! + m[0].length);
  const lines = text.split(/\r\n?|\n/);
  const seen = new Map<string, VerificationResult["findings"][number]>();
  const rejected = new Set<string>();
  for (const item of candidates) {
    const block = (blockedReason: string) => {
      const id = JSON.stringify([
        item.lineId,
        canonical(item.quote),
        canonical(item.claim),
        blockedReason,
      ]);
      if (!rejected.has(id)) {
        rejected.add(id);
        result.blockedClaims.push({ ...item, blockedReason });
      }
    };
    const line = lines[item.lineId - 1],
      q = item.quote;
    if (!line || !q.trim()) {
      block("Missing source line or quotation");
      continue;
    }
    const positions: number[] = [];
    for (let n = line.indexOf(q); n >= 0; n = line.indexOf(q, n + 1)) {
      if (
        (word.test(q[0]) && word.test(line[n - 1] ?? "")) ||
        (word.test(q.at(-1)!) && word.test(line[n + q.length] ?? ""))
      )
        continue;
      positions.push(n);
    }
    if (item.offset === undefined && positions.length > 1) {
      block("Repeated quote on this line. Include more context.");
      continue;
    }
    const at = item.offset ?? positions[0] ?? -1;
    if (!positions.includes(at)) {
      block("No exact source span on line " + item.lineId);
      continue;
    }
    if (injection.test(line.slice(0, at + q.length))) {
      block("Instruction directed at the analyzer");
      continue;
    }
    const implied =
      /^(?:\d+|\w+) (pages?|screens?|slides?|videos?|revisions?)$/i.exec(
        item.claim,
      );
    const prior = line.slice(0, at);
    const ellipsis =
      implied &&
      item.claim === q + " " + implied[1] &&
      prior.includes(" " + implied[1]) &&
      /\b(?:now|instead|actually) (?:only )?$/i.test(prior);
    const issue = ellipsis ? undefined : unsupported(item);
    if (issue) {
      block(issue);
      continue;
    }
    const localStatus = classify(item, line, at);
    const issueMeaning =
      !ellipsis && localStatus === "confirmed"
        ? support(item, line, at)
        : undefined;
    const future =
      localStatus === "excluded" &&
      /\b(?:later|phase (?:two|2|ii)|next phase|not in phase one|after launch|yet)\b/i.test(
        line
          .slice(0, at)
          .split(/[.!?;]/)
          .pop() + line.slice(at).split(/[.!?;]/)[0],
      );
    const status = issueMeaning ? "unclear" : localStatus;
    const key = JSON.stringify([
      status,
      item.topic,
      canonical(item.claim),
      future,
      item.phase,
      /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|monthly|weekly)\b/i.test(
        item.claim,
      )
        ? [item.lineId, at]
        : undefined,
    ]);
    const start = starts[item.lineId - 1] + at,
      end = start + q.length;
    const old = seen.get(key);
    if (old) {
      if (
        old.start !== start &&
        !(old.evidence || []).some((e) => e.start === start)
      )
        (old.evidence ??= [
          {
            lineId: old.lineId,
            start: old.start,
            end: old.end,
            quote: old.quote,
          },
        ]).push({ lineId: item.lineId, start, end, quote: q });
      continue;
    }
    const reason =
      issueMeaning ??
      (status === item.status
        ? item.reason
        : status === "excluded"
          ? "Source rejects or defers this work"
          : "Source is tentative");
    const entry = { ...item, status, reason, start, end };
    if (item.intent || item.assessment || issueMeaning)
      entry.support = issueMeaning
        ? "uncertain"
        : item.assessment
          ? "model-reviewed"
          : "literal";
    if (future && (item.intent || item.assessment)) entry.phase = "future";
    else if (
      status === "unclear" &&
      /\b(if|unless|might|maybe|could|optional)\b/i.test(
        (line.slice(0, at).split(boundary).pop() ?? "") + q +
        afterQuote(line, at, q).split(boundary)[0],
      )
    )
      entry.phase = "conditional";
    seen.set(key, entry);
    result.findings.push(entry);
  }
  return result;
};
