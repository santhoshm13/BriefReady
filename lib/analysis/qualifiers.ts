import type { VerifiedFinding } from "../contracts";

export const flexibleDeadline =
  /\b(?:no (?:fixed |hard |set |firm |specific )?(?:deadline|due date|launch date)|(?:deadline|due date|launch date) (?:is )?(?:flexible|undecided|not (?:fixed|set|final)))\b/i;

export const guestAccess = /\b(?:guest (?:checkout|ordering|access|booking)|(?:order|book|checkout|check out|purchase|browse|access|register)\b.{0,35}\bwithout (?:creating |having |using |making )?(?:an? )?(?:account|log[- ]?in|logging in|registration|signing in|signing up))\b/i;

// A qualifier may sit just outside the quoted noun. Keep the evidence offsets intact.
export function reviewQualifiers(source: string, findings: VerifiedFinding[]) {
  const styles: VerifiedFinding[] = [];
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
    const literal = f.support !== "uncertain" && f.assessment?.supported !== false &&
      !/\b(?:maybe|might|possibly|optional|unless|if|later|not required|don't|do not|cannot support)\b/i.test(clause);
    const alternative = /\b(?:no|exclude|without|not)\b[^,;.!?]{1,80},\s*$/i.test(before) &&
      /^only\s+(?!if\b|when\b|after\b|later\b|for\b|during\b|once\b|in\b|without\b|not\b)/i.test(f.quote);
    if (literal && f.phase !== "future" && (alternative ||
      (f.topic === "budget" && /\b(?:cannot|can't|must not|should not|not to) exceed\s*(?:[₹$€£]|INR|USD)?\s*\d|\bno more than\s*[₹$€£]?\d/i.test(f.quote)) ||
      (/^(?:only (?:pick[- ]?up|collection|delivery)|(?:pick[- ]?up|collection|delivery) only)$/i.test(f.quote.trim()) &&
        !/\b(?:no|without|not)\s*$/i.test(before)) ||
      (guestAccess.test(f.quote) && !/\b(?:no|not|cannot|can't|never|disable|disallow|prevent)\b/i.test(clause))
    )) {
      f.status = "confirmed";
      delete f.phase;
      f.reason = "The source explicitly specifies this requirement or limit.";
    }
    if (f.topic === "acceptance" && f.status !== "excluded" &&
        /\b(?:100\s*%\s*(?:accurate|accuracy|correct)|perfect accuracy|zero errors)\b/i.test(f.quote)) {
      uncertain("Accuracy risk: agree on a test set, a measurable target and how failures will be handled.");
    } else if (f.topic === "timeline" && /\b(?:date|deadline|timeline|schedule)\b.{0,24}\b(?:not (?:yet )?(?:finali[sz]ed|confirmed|set|decided)|pending|undecided|tbd)\b/i.test(clause)) {
      uncertain("The date is still undecided.");
    } else if (f.topic === "roles" && /\b(?:everything else|all remaining work|the rest|anything else)\b/i.test(f.quote)) {
      uncertain("Specify which remaining tasks are assigned to each party.");
    } else if ((f.topic === "timeline" || /deadline|due date|launch date/i.test(f.quote)) &&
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
    // A request verb and article may precede the unresolved visual style.
    const prefix = /^(?:(?:build|create|design|develop|make)\s+)?(?:(?:a|an|the)\s+)?/i.exec(f.claim)?.[0] ?? "";
    const style = /^(?:premium(?:-looking)?|modern|sleek|elegant|attractive|professional-looking|beautiful|stylish)\b/i.exec(f.claim.slice(prefix.length));
    if (style && f.status === "confirmed" && ["deliverables", "features"].includes(f.topic)) {
      const rest = f.claim.slice(prefix.length + style[0].length).trim();
      const index = f.quote.toLowerCase().indexOf(style[0].toLowerCase());
      if (!rest) uncertain("Specify the visual style or provide a reference.");
      else if (index >= 0 && f.quote.includes(rest)) {
        f.claim = prefix.replace(/\ban?\s+$/i, /^[aeiou]/i.test(rest) ? "an " : "a ") + rest;
        const start = f.start + index;
        if (!findings.some(other => other !== f && other.start === start && other.status === "unclear")) {
          styles.push({id: f.id + "-style", topic: f.topic, status: "unclear", quote: source.slice(start, start + style[0].length),
            claim: style[0], lineId: f.lineId, start, end: start + style[0].length,
            reason: "Specify the visual style or provide a reference."});
        }
      }
    }
  }
  findings.push(...styles);
  for (let i = findings.length - 1; i >= 0; i--) {
    const tail = findings[i];
    if (tail.topic !== "budget" || !/^(?:possibly|maybe|perhaps) (?:more|less|higher|lower)$/i.test(tail.quote)) continue;
    const amount = findings.find(f => f.topic === "budget" && f.status === "unclear" &&
      f.lineId === tail.lineId && f.end <= tail.start && /\d/.test(f.quote) &&
      /^[,\s]*$/.test(source.slice(f.end, tail.start)));
    if (amount) {
      amount.end = tail.end;
      amount.quote = amount.claim = source.slice(amount.start, amount.end);
      findings.splice(i, 1);
    }
  }
}
