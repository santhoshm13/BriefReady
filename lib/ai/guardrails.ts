import type { Candidate } from "../contracts";

const relativeDate =
  /\b(?:today|tomorrow|tonight|asap|next (?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in \d+ (?:days?|weeks?|months?))\b/i;
const excluded =
  /^(?:no(?! (?:more than|later than|less than|fewer than|limit|deadline|budget|problem|extra cost)\b)|without|(?:we |i )?(?:do not|don['’]t) (?:need|want|include|add))\s+/i;
const mixed = /[.!?;,] .|\b(?:but|except|instead|however|unless)\b/i;

// Only compare unqualified total counts. Different subprojects, ranges and
// phases need a contextual decision in the review engine.
function count(item: Candidate) {
  if (item.topic !== "deliverables" || item.status === "excluded") return;
  const match = item.quote
    .trim()
    .match(/^(?:(?:we )?need |(?:a )?(?:site|app) with )?(?:exactly )?(\d+) (pages?|screens?)[.!]?$/i);
  if (match) return {
    unit: match[2].toLowerCase().replace(/s$/, ""),
    value: Number(match[1]),
    label: match[1] + " " + match[2],
  };
}

// Split a definite product request from disputed totals. Never infer a product
// from a quantity alone or reinterpret a tentative request as a commitment.
function separateProduct(items: Candidate[], lines: string[]): Candidate[] {
  const request = lines.join("\n");
  if (
    !items.length ||
    /\b(?:cancel\w*|instead|replace|except|maybe|if|or|without|no|not|scrap|drop|later|optional|phase|between|rather|unless|might|could|perhaps|don['’]t)\b/i.test(
      request,
    )
  )
    return items;
  const match = request.match(
    /^\s*(?:(?:we|i) (?:need|want)|(?:please )?(?:build|design|create|make)) (?:an? )?((?:mobile |web |desktop )?(?:website|site|app|application|portal|dashboard|catalogue|catalog|brochure|report|prototype)) with (?:exactly )?(\d+) (pages?|screens?)\b/i,
  );
  if (!match) return items;
  const [, product, firstCount, unit] = match;
  const base = product.toLowerCase().replace(/s$/, "");
  const family = /site$/.test(base)
    ? /\b(?:web)?site\b/i
    : /app(?:lication)?$/.test(base)
      ? /\bapp(?:lication)?\b/i
      : new RegExp("\\b" + base + "\\b", "i");
  const quantity = new RegExp("\\b(\\d+)[ -]+" + unit.replace(/s$/i, "") + "s?\\b", "i");
  const totals = new Set<string>();
  for (const item of items) {
    if (item.topic !== "deliverables" || !lines[item.lineId - 1]?.includes(item.quote)) continue;
    const count = item.quote.match(quantity);
    if (family.test(item.claim) && (item.status !== "unclear" || !count)) return items;
    if (count && item.status === "unclear") totals.add(count[1]);
  }
  if (totals.size < 2 || !totals.has(firstCount)) return items;
  const lineId = lines.findIndex((line) => line.trim().length > 0) + 1;
  if (!lines[lineId - 1]?.includes(product)) return items;
  return [
    {
      id: "source-product-" + lineId,
      lineId,
      quote: product,
      topic: "deliverables",
      claim: product[0].toUpperCase() + product.slice(1),
      status: "confirmed",
      reason: "The request explicitly names the product. Its size remains open.",
    },
    ...items,
  ];
}

// Never promote a model candidate to confirmed. The verifier still checks
// offsets, context, polarity and unsupported claims against the full source.
export function guardCandidates(items: Candidate[], text: string): Candidate[] {
  const lines = text.split(/\r\n|\n|\r/);
  const cited = (item: Candidate) => lines[item.lineId - 1]?.includes(item.quote);
  const totals = items.filter(cited).map(count);
  const guarded = items.map((item): Candidate => {
    if (!cited(item)) return item;
    const quote = item.quote.trim();
    // A vague ordering qualifier should identify the decision, without
    // treating a possible fulfilment method as a requested feature.
    if (
      item.status === "unclear" &&
      item.topic === "features" &&
      !/\b(?:fulfil{1,2}ment|pickup|delivery|shipping)\b/i.test(item.claim) &&
      /\b(?:basic|standard|simple|normal|usual)\b/i.test(quote) &&
      !/\b(?:pick[ -]?up|collect(?:ion)?|deliver(?:y|ies|ed)?|shipping|fulfil{1,2}ment|dine[ -]?in)\b/i.test(
        text,
      )
    ) {
      const line = lines[item.lineId - 1];
      const start = line.indexOf(item.quote);
      const ordering = line
        .slice(start)
        .match(/^(?:basic|standard|simple|normal|usual)\s+(?:online\s+)?ordering\b/i);
      if (
        ordering &&
        line.lastIndexOf(item.quote) === start &&
        ordering[0].includes(item.quote) &&
        items.some(
          (other) =>
            other.lineId === item.lineId &&
            other.status === "confirmed" &&
            other.topic === "features" &&
            /\bordering\b/i.test(other.quote) &&
            cited(other),
        )
      ) {
        return {
          ...item,
          quote: ordering[0],
          claim: "Order fulfilment details",
          reason: "Clarify how orders will reach customers. No fulfilment method was specified.",
        };
      }
    }
    // Generic identical claims collapse into one finding in the review engine.
    // Keep both cited alternatives, leaving unsupported numbers for verification.
    const total = count(item);
    if (total && totals.some((other) => other?.unit === total.unit && other.value !== total.value)) {
      return {
        ...item,
        claim: /\d/.test(item.claim) ? item.claim : total.label,
        status: "unclear",
        reason: item.status === "unclear" ? item.reason : "Different counts were supplied. Confirm the total.",
      };
    }
    if (item.topic === "timeline" && item.status !== "excluded" && relativeDate.test(quote)) {
      const generic = /^(?:timeline|deadline|delivery|launch|date|schedule)(?: date)?$/i.test(item.claim.trim());
      if (item.status === "unclear" && !generic) return item;
      return { ...item, claim: generic ? quote : item.claim, status: "unclear", reason: "Confirm the calendar date." };
    }
    if (item.status !== "confirmed") return item;
    // Keep explicit responsibility when the model shortens an assigned task
    // to a noun phrase. Never replace a claim containing unsupported numbers.
    if (item.topic === "roles" && !mixed.test(quote) &&
        /^(?:the )?(?:developer|builder|freelancer|client|designer|agency|we|i|you) (?:will )?(?:handles?|provides?|manages?|performs?|takes? care of) (?:the )?(?:post[- ]launch )?(?:maintenance|support)\b/i.test(quote) &&
        /\b(maintenance|support)\b/i.test(item.claim) &&
        !/\b(developer|builder|freelancer|client|designer|agency|we|i|you)\b/i.test(item.claim) &&
        (item.claim.match(/\d+/g) ?? []).every(n => quote.match(/\d+/g)?.includes(n))) {
      return {...item, claim: quote};
    }
    if (/^(?:maybe|perhaps|possibly|optional(?:ly)?|we might|we may)\b/i.test(quote)) {
      return { ...item, status: "unclear", reason: "This request is tentative." };
    }
    if ((item.topic === "features" || item.topic === "deliverables") &&
        (excluded.test(quote) || /\b(?:in phase (?:[2-9]|\d{2,})|out of scope)[.!]?$/i.test(quote))) {
      if (mixed.test(quote)) {
        return { ...item, status: "unclear", reason: "Check which part of the request is excluded." };
      }
      return { ...item, status: "excluded", reason: "The client excludes this from current scope." };
    }
    return item;
  });
  return separateProduct(guarded, lines);
}
