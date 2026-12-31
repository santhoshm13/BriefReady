import assert from "node:assert/strict";

// Offline demo inputs only. No production code should import annotations.
export const presetAnnotations = {
  1: [
    ["deliverables", "website"],
    ["features", "modern", "unclear"],
    ["timeline", "quickly", "unclear"],
  ],
  2: [
    ["deliverables", "website"],
    ["deliverables", "menu page"],
    ["features", "online ordering"],
    ["features", "standard online ordering", "unclear", "Fulfilment method"],
    ["timeline", "quickly", "unclear"],
    ["features", "online payments", "excluded"],
    ["features", "modern", "unclear"],
  ],
  6: [
    ["deliverables", "site"],
    ["deliverables", "3 pages"],
    ["deliverables", "5 pages"],
  ],
  15: [
    ["deliverables", "one page"],
    ["features", "contact form"],
    ["content", "I supply copy and photos"],
    ["roles", "You deploy to my hosting"],
    ["timeline", "10 February 2027"],
    ["budget", "₹8,000"],
    ["acceptance", "a test message reaches my inbox"],
  ],
};

export function annotate(input, annotations) {
  return annotations.map(([topic, quote, status = "confirmed", claim = quote, last = false], i) => {
    const start = last ? input.lastIndexOf(quote) : input.indexOf(quote);
    assert.ok(start >= 0, quote);
    const lineId = input.slice(0, start).split("\n").length;
    assert.ok(input.split("\n")[lineId - 1].includes(quote));
    return {
      id: "f" + i,
      topic,
      quote,
      claim,
      start,
      end: start + quote.length,
      lineId,
      status,
      reason: "Test annotation",
    };
  });
}
