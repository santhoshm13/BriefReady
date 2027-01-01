import type { VerifiedFinding } from "../contracts";

export const flexibleDeadline =
  /\b(?:no (?:fixed |hard |set |firm |specific )?(?:deadline|due date|launch date)|(?:deadline|due date|launch date) (?:is )?(?:flexible|undecided|not (?:fixed|set|final)))\b/i;

// A qualifier may sit just outside the quoted noun. Keep the evidence offsets intact.
export function reviewQualifiers(source: string, findings: VerifiedFinding[]) {
  for (const f of findings) {
    if (f.phase === "superseded" || f.intent === "reference") continue;
    const before = source.slice(0, f.start).split(/[.!?;\n]|\bbut\b/i).pop() ?? "";
    const after = source.slice(f.end).split(/[.!?;\n]|\bbut\b/i)[0];
    const clause = before + f.quote + after;
    function includePrefix(prefix: string) {
      f.start -= prefix.length;
      f.quote = prefix + f.quote;
      if (f.offset !== undefined) f.offset -= prefix.length;
    }
    // Keep the actor attached to a short screen citation for scope comparisons.
    if (/\b(?:panel|dashboard|console)\b/i.test(f.quote) &&
        /\b(?:admins?|administrators?|administrative)\b[^,:\n]{0,80}$/i.test(before) &&
        !/\b(?:customer|user|buyer|vendor|seller|student|client)\b/i.test(f.quote)) {
      includePrefix(before.match(/\b(?:admins?|administrators?|administrative)\b[^,:\n]{0,80}$/i)![0]);
    }
    const uncertain = (reason: string) => {
      f.status = "unclear";
      f.reason = reason;
      delete f.phase;
    };
    if ((f.topic === "timeline" || /deadline|due date|launch date/i.test(f.quote)) &&
        flexibleDeadline.test(clause)) {
      if (!flexibleDeadline.test(f.quote) && /\bno\s+$/i.test(before)) {
        includePrefix(before.match(/\bno\s+$/i)![0]);
      }
      f.topic = "timeline";
      uncertain("Clarify whether delivery is flexible or has a required date.");
    } else if (["roles", "content"].includes(f.topic) &&
        /\b(?:who (?:will|should|provides?)|or (?:maybe |perhaps )?(?:we|you|our|your|the client|they|i)\b|(?:decide|confirm|determine) later|undecided|not (?:yet )?decided|to be decided)\b/i.test(clause) &&
        !/\b(?:no need|not required|out of scope|do not need)\b/i.test(clause)) {
      uncertain("Confirm who will be responsible for this work.");
    } else if (f.topic === "budget" && f.status !== "excluded" &&
        /\b(?:around|approximately|roughly|maybe more|possibly more|flexible|about)\b/i.test(clause)) {
      uncertain("Confirm the spending limit or agreed range.");
    }
  }
}
