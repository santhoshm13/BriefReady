import type { Candidate } from "../contracts";
import {
  background,
  clauses,
  commercial,
  courtesy,
  materials,
  reference,
  services,
} from "../analysis/intent";

const quantity =
  /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|half|twice|monthly|weekly|daily)\b/i;
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
// A quotation may already include the sentence delimiter. Do not borrow
// qualifiers from the next sentence just because the period was quoted.
export function afterQuote(line: string, at: number, quote: string) {
  return /[.!?;][”’"')]*\s*$/.test(quote) ? "" : line.slice(at + quote.length);
}

export function support(c: Candidate, line: string, at: number) {
  const q = clean(c.quote),
    claim = clean(c.claim);
  const segment =
    clauses(line).find((s) => at >= s.at && at < s.at + s.quote.length)
      ?.quote || c.quote;
  const before =
    line
      .slice(0, at)
      .split(/[.!?;]/)
      .pop() || "";
  const after = afterQuote(line, at, c.quote);
  if (c.status !== "confirmed") return;
  // Check the subject outside the quoted span too. A feature name alone can
  // be a perfectly literal quotation of another company's product.
  const clause = (before + c.quote).split(/\b(?:but|whereas|however|while|instead|and (?:we|i) (?:need|want))\b/i).pop() ?? "";
  if (/\b(?:competitors?|rivals?|their (?:app|site|platform)|reference (?:app|site))\b/i.test(clause))
    return "Reference only. Check whether the client wants this in their own project.";
  if (/\b(?:provided that|subject to|depends on|depending on|only after|pending approval|assuming)\b/i.test(clause)
      || /^\s*[,—-]?\s*(?:provided that|subject to|depends on|depending on|only if|if|unless|pending approval)\b/i.test(after))
    return "This requirement depends on a condition. Confirm it first.";
  if (/\b(?:used to|previously|originally|formerly|old (?:app|site)|existing (?:app|site) (?:has|includes))\b/i.test(clause))
    return "Earlier scope. Check whether this still applies.";
  if (c.assessment && !c.assessment.supported)
    return "Model identified insufficient evidence";
  if (
    c.assessment &&
    [c.assessment.actor, c.assessment.action, c.assessment.object].some(
      (s) =>
        s &&
        !["unknown", "unspecified"].includes(clean(s)) &&
        !clean(segment).includes(clean(s)),
    )
  )
    return "Actor, action or object needs review";
  if (c.topic === "content" && ((!materials.test(q) &&
      !/\b(?:we|i|client|team)(?:['’]ll| will| shall)? (?:provide|supply|send|share|prepare) .{1,60}\b(?:details|bios?|profiles?|information|data|records?|descriptions?|specifications?)\b/i.test(q)) ||
      commercial.test(q)))
    return "No supported commitment to supply project materials";
  if (
    !["budget", "timeline"].includes(c.topic) &&
    (commercial.test(q) || courtesy.test(q))
  )
    return "Commercial or conversational statement";
  if (
    /^(?:can|will|would|could|should|do)\s+(?:you|we)\b/i.test(segment) &&
    c.topic === "content"
  )
    return "Responsibility is a question";
  if (
    /^(website|app|site|store|dashboard|checkout|saas|admin|web app|platform|application|api|login|payment|portfolio)$/i.test(
      q,
    ) &&
    (background.test(segment) ||
      services.copywriting.test(segment) ||
      services.repair.test(segment) ||
      services.redesign.test(segment) ||
      services.performance.test(segment) ||
      services.migration.test(segment) ||
      services.design.test(segment))
  )
    return "Referenced system does not establish new work";
  if (reference.test(q) && c.intent !== "service")
    return "Reference does not confirm implementation";
  if (quantity.test(q) || quantity.test(claim)) {
    if (q !== claim) return "Amount, object or frequency differs from source";

    if (
      /(?:up to|at least|at most|about|roughly|approximately|between|more than|less than|\d+\s*[-–]|to)\s*$/i.test(
        before,
      ) &&
      quantity.test(q) &&
      !/^(?:up to|at least|at most|about)/i.test(q)
    )
      return "Preserve the original bound or range";
    if (
      /^\s*(?:per |every |a )?(?:monthly|weekly|daily|week|month|year)\b/i.test(
        after,
      )
    )
      return "Preserve frequency";
  }
  if (
    /^(?:no|not|without|exclude|do not|don['’]t)\b/i.test(c.claim) &&
    !/\b(?:no|not|without|exclude|do not|don['’]t)\b/i.test(segment)
  )
    return "Unsupported exclusion";
  if (q === claim) return;
  // An ordered phrase can support a shorter label, but reversing roles cannot.
  if (
    !q.includes(claim) ||
    (/\b(?:we|i|client|you|owner|provider)\b/.test(q) &&
      !/\b(?:we|i|client|you|owner|provider)\b/.test(claim))
  )
    return "Claim changes the source action, object or actor";
  if (
    /\b(?:fix|repair|redesign|write|migrate|remove|replace|optimize|maintain)\b/.test(
      q.replace(claim, ""),
    )
  )
    return "Action omitted from claim";
}
