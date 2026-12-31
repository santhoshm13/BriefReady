import type { VerifyFindings } from "../contracts";

function numbers(value: string): string[] {
  return value.replace(/(?<=\d),(?=\d)/g, "").match(/\d+(?:\.\d+)?/g) ?? [];
}

// Isolated adapter for the workspace. Coordinates are UTF-16 source offsets.
export const verifyFindings: VerifyFindings = (text, candidates) => {
  const lines = [...text.matchAll(/([^\r\n]*)(?:\r\n|\n|\r|$)/g)];
  const findings: ReturnType<VerifyFindings>["findings"] = [];
  const blockedClaims = [];
  for (const candidate of candidates) {
    const { lineId, quote, claim, status } = candidate;
    const line = lines[lineId - 1];
    const offset = line?.[1].indexOf(quote) ?? -1;
    const before = line?.[0]
      .slice(0, offset)
      .split(/[.!?;,]|\b(?:but|however|instead)\b/i)
      .at(-1);
    const clause = (before + " " + quote).split(/\bbut\b/i)[0];
    let blockedReason = "";
    if (!line || offset < 0) blockedReason = "Quote not found on the cited line.";
    else if (line[0].lastIndexOf(quote) !== offset)
      blockedReason = "Multiple possible matches on the cited line.";
    else if (numbers(claim).some((n) => !numbers(quote).includes(n)))
      blockedReason = "Number not supported by the quote.";
    else if (
      status === "confirmed" &&
      !/\b(?:one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages?|screens?)\b/i.test(quote) &&
      /\b(?:one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages?|screens?)\b/i.test(claim)
    )
      blockedReason = "Page or screen count needs confirmation.";
    else if (
      status === "confirmed" &&
      /\b(no(?! more than| later than| less than)|not|without|don['’]t|never|maybe|optional|phase [2-9]|deferred)\b/i.test(
        clause,
      )
    )
      blockedReason = "The wording suggests a possible exclusion or condition.";
    if (blockedReason || !line) {
      blockedClaims.push({ ...candidate, blockedReason });
    } else {
      const start = line.index + offset;
      // Keep styling qualifiers in their own unresolved finding.
      const clean =
        status === "confirmed" && candidate.topic === "deliverables"
          ? claim.replace(/\b(modern|sleek|minimalist|simple|beautiful)\s+/gi, (word, adjective) =>
              candidates.some(
                (f) =>
                  f.status === "unclear" &&
                  f.lineId === lineId &&
                  f.quote.toLowerCase().includes(adjective.toLowerCase()),
              )
                ? ""
                : word,
            )
          : claim;
      findings.push({ ...candidate, claim: clean.trim() || claim, start, end: start + quote.length });
    }
  }
  return { findings, blockedClaims };
};
