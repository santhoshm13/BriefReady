import type { Candidate } from "../contracts";

const relativeDate = /\b(?:today|tomorrow|tonight|asap|next (?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in \d+ (?:days?|weeks?|months?))\b/i;
const excluded = /^(?:no(?! (?:more than|later than|less than|fewer than|limit|deadline|budget|problem|extra cost)\b)|without|(?:we |i )?(?:do not|don['’]t) (?:need|want|include|add))\s+/i;
const mixed = /[.!?;,] .|\b(?:but|except|instead|however|unless)\b/i;

// Only compare unqualified total counts. Different subprojects, ranges and
// phases need a contextual decision in the review engine.
function count(item: Candidate) {
  if (item.topic !== "deliverables" || item.status === "excluded") return;
  const match = item.quote.trim().match(/^(?:(?:we )?need |(?:a )?(?:site|app) with )?(?:exactly )?(\d+) (pages?|screens?)[.!]?$/i);
  if (match) return { unit: match[2].toLowerCase().replace(/s$/, ""), value: Number(match[1]) };
}

// Never promote a model candidate to confirmed. The verifier still checks
// offsets, context, polarity and unsupported claims against the full source.
export function guardCandidates(items: Candidate[], text: string): Candidate[] {
  const lines = text.split(/\r\n|\n|\r/);
  const cited = (item: Candidate) => lines[item.lineId - 1]?.includes(item.quote);
  const totals = items.filter(cited).map(count);
  return items.map(item => {
    if (!cited(item)) return item;
    const quote = item.quote.trim();
    // A vague ordering qualifier should identify the decision, without
    // treating a possible fulfilment method as a requested feature.
    if (item.status === "unclear" && item.topic === "features" &&
        !/\b(?:fulfil{1,2}ment|pickup|delivery|shipping)\b/i.test(item.claim) &&
        /\b(?:basic|standard|simple|normal|usual)\b/i.test(quote) &&
        !/\b(?:pick[ -]?up|collect(?:ion)?|deliver(?:y|ies|ed)?|shipping|fulfil{1,2}ment|dine[ -]?in)\b/i.test(text)) {
      const line = lines[item.lineId - 1];
      const start = line.indexOf(item.quote);
      const ordering = line.slice(start).match(/^(?:basic|standard|simple|normal|usual)\s+(?:online\s+)?ordering\b/i);
      if (ordering && line.lastIndexOf(item.quote) === start &&
          ordering[0].includes(item.quote) && items.some(other =>
            other.lineId === item.lineId && other.status === "confirmed" &&
            other.topic === "features" && /\bordering\b/i.test(other.quote) && cited(other))) {
        return { ...item, quote: ordering[0], claim: "Order fulfilment details",
          reason: "Clarify how orders will reach customers. No fulfilment method was specified." };
      }
    }
    if (item.status !== "confirmed") return item;
    if (item.topic === "timeline" && relativeDate.test(quote)) {
      return { ...item, status: "unclear", reason: "Confirm the calendar date." };
    }
    if (item.topic === "features" && excluded.test(quote)) {
      if (mixed.test(quote)) {
        return { ...item, status: "unclear", reason: "Check which part of the request is excluded." };
      }
      return { ...item, status: "excluded", reason: "The client explicitly excludes this feature." };
    }
    const total = count(item);
    if (total && totals.some(other => other?.unit === total.unit && other.value !== total.value)) {
      return { ...item, status: "unclear", reason: "Different counts were supplied. Confirm the total." };
    }
    return item;
  });
}
