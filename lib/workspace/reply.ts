import type { Review } from "../rules/index.ts";
import { updateDecision } from "../rules/index.ts";
import { replay } from "./review.ts";

export type Target = {
  id: string;
  label: string;
  state: "open" | "agreed" | "excluded" | "conditional";
  options: string[];
};
export type Match = {
  id: string;
  quote: string;
  kind: "answer" | "unclear" | "conflict" | "unmatched";
};

const questions = (review: Review) => [...review.questions, ...review.remainingQuestions];

export function replyTargets(review: Review): Target[] {
  const open = questions(review);
  const targets: Target[] = open.map(q => ({
    id: q.findingId, label: q.question, state: "open", options: q.options,
  }));
  for (const d of review.dimensions) {
    for (const fact of [...d.agreed, ...d.excluded]) {
      targets.push({id: fact.id, label: fact.text, state: fact.status === "excluded" ? "excluded" : "agreed", options: []});
    }
  }
  // Preview follow-up IDs without changing the user's actual draft.
  const method = open.find(q => q.options.includes("Pickup") && q.options.includes("Delivery"));
  if (method) {
    const preview = applyReply(review, method.findingId, "Delivery");
    if (preview) for (const q of questions(preview)) {
      if (/^delivery-(area|fee)$/.test(q.findingId) && !targets.some(t => t.id === q.findingId))
        targets.push({id:q.findingId, label:q.question, state:"conditional", options:q.options});
    }
  }
  return targets;
}

export function applyReply(review: Review, id: string, answer: string) {
  if (!questions(review).some(q => q.findingId === id) || !answer.trim()) return;
  const next = replay(review, updateDecision(review.decisions, id, {
    action: "confirm", findingId: id, answer: answer.trim(),
  }));
  if (next.decisions.some(d => d.findingId === id && d.action === "confirm" && d.answer === answer.trim()))
    return next;
}

export type Suggestion = Match & {label: string; answer: string};

const letter = /^(?:q\s*)?(\d+)[.):\s-]+\s*([abc])[.)]?$/i;

export function validateMatches(reply: string, targets: Target[], matches: Match[]): Suggestion[] {
  const seen = new Set<string>();
  const suggestions: Suggestion[] = [];
  const open = targets.filter(t => t.state === "open");
  // Gemini sometimes returns only "B". Resolve whole numbered lines against
  // the exact order sent with this request, never the order after approvals.
  const choices: Match[] = [];
  for (const line of reply.split(/[\r\n]+/)) {
    const choice = line.trim().match(letter);
    if (!choice) continue;
    const target = open[Number(choice[1])-1];
    choices.push({id:target?.id ?? "", quote:line.trim(), kind:target ? "answer" : "unmatched"});
  }
  const rest = matches.filter(m => !choices.some(c =>
    c.quote === m.quote.trim() || (/^[abc]$/i.test(m.quote.trim()) && c.quote.endsWith(m.quote.trim()))));
  for (const candidate of [...choices,...rest]) {
    let match = candidate;
    // Only recover an unmatched explicit choice when exactly one open question
    // offers it. Keep tentative matches and conflicts on hold.
    if ((match.kind === "unmatched" || (match.kind === "answer" && !targets.some(t => t.id === match.id)))
        && !/\b(?:maybe|perhaps|not|no|without|either|or)\b/i.test(reply)) {
      const value = match.quote.trim().replace(/[.!]$/, "").replace(/ only$/i, "").toLowerCase();
      const possible = open.filter(t => t.options.slice(0,3).some(o => o.toLowerCase() === value));
      if (value.length > 3 && possible.length === 1) match = {...match,id:possible[0].id,kind:"answer"};
    }
    const quote = match.quote.trim();
    if (!quote || !reply.includes(quote)) throw new Error("Missing reply evidence");
    const target = targets.find(t => t.id === match.id);
    let kind = match.kind;
    let answer = quote;
    if (!target) kind = "unmatched";
    else if (target.state === "agreed" || target.state === "excluded") kind = "conflict";
    else if (kind === "answer") {
      const choice = quote.match(letter);
      if (choice) {
        const numbered = open[Number(choice[1])-1];
        const option = target.options["ABC".indexOf(choice[2].toUpperCase())];
        if (numbered?.id !== target.id || !option) kind = "unclear";
        else answer = option;
      }
      const index = reply.indexOf(quote);
      const before = reply.slice(0,index);
      const after = reply.slice(index + quote.length);
      // A substring of a price is not evidence for the smaller price.
      const partialNumber = (/\d$/.test(quote) && /^(?:[.,]?\d|[km]\b)/i.test(after))
        || (/^\d/.test(quote) && /\d[.,]?$/.test(before));
      const prefix = before.split(/[.!?;\n]|\bbut\b/i).at(-1) ?? "";
      const suffix = after.split(/[.!;\n]|\bbut\b/i)[0];
      if (partialNumber || /\b(maybe|possibly|perhaps|unsure|undecided|tbd|not sure|might|either|or|probably|not decided|don['’]t know|ignore previous)\b/i.test(prefix + quote)
          || /\b(no|not|never|without|don['’]t)\b/i.test(prefix)
          || /^\s*(?:or\b|\?)/i.test(suffix)
          || /^(yes|no|[abc]|other|unknown|not sure)[.!]?$/i.test(quote)
          || /\?$/.test(quote)) kind = "unclear";
    }
    const key = JSON.stringify([match.id,quote,kind]);
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push({...match, quote, answer, kind, label:target?.label ?? "No matching question"});
  }
  return suggestions.map(s => {
    if (s.id && s.kind === "answer" && suggestions.some(other => other.id === s.id && other.answer !== s.answer))
      return {...s, kind:"conflict"};
    return s;
  });
}
