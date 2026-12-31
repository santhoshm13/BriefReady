import {
  clauses,
  services,
  nonBuild,
  engagements,
  background,
  commercial,
  courtesy,
  materials,
  reference,
} from "./intent";
import type { Candidate, Topic, VerificationResult } from "../contracts";
import { verifyFindings, injection } from "../verifier";

const patterns: [Topic, RegExp, boolean?][] = [
  [
    "deliverables",
    /\b(?:website|site|app(?:lication)?|portfolio|logo|store|catalogue|gallery|landing page|menu page|(?:\d+|one|two|three|four|five)[ -]pages?)\b/gi,
  ],
  [
    "features",
    /\b(?:online ordering|(?:online )?payments?|login|guest checkout|checkout|contact form|search|sms|subscriptions|animations|booking|SVG|PNG)\b/gi,
  ],
  [
    "features",
    /\b(?:standard online ordering|modern|[\w]+[-‑](?:like|style)|similar to \w+|inspired by \w+|like \w+)\b/gi,
    true,
  ],
  [
    "timeline",
    /\b(?:quickly|asap|tomorrow|soon|next \w+|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi,
    true,
  ],
  [
    "timeline",
    /\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/gi,
  ],
  [
    "budget",
    /(?:up to |at least |approximately )?(?:[$₹£€]|INR|USD|EUR|GBP)\s*\d+(?:[,.]\d+)*(?:\s*(?:to|[-–])\s*[$₹£€]?\d+(?:[,.]\d+)*)?(?: (?:monthly|weekly|per (?:month|day|hour|year)))?/gi,
  ],
  ["budget", /\b(?:at most |at least |up to )?\d+(?:\.\d+)?%/g],
  ["timeline", /\b\d{4}-\d{2}-\d{2}\b/g],
  [
    "content",
    /\b(?:I|we|you|client) (?:(?:will|might|may|can) )?(?:supply|provide|send|write|create) [^.!?;]+/gi,
  ],
  ["roles", /\b(?:you|we|I) (?:will )?(?:deploy|host|maintain) [^.!?;]+/gi],
  ["acceptance", /\bdone when [^.!?;]+/gi],
];

patterns.push(
  [
    "deliverables",
    /\b(?:mobile app(?:lication)?|iOS|Android|MVP|minimum viable product|e[- ]?commerce|marketplace|SaaS|dashboard|API|backend|chatbot|portal|automation|learning platform|custom software|web app|transportation platform|rental platform|booking system)\b/gi,
  ],
  [
    "deliverables",
    /\b(?:renting out|renting|rent|leasing|selling|connecting|matching|connecting buyers and sellers)\s+[^.!?,;\n]{2,90}/gi,
  ],
  [
    "features",
    /\b(?:user profiles?|accounts?|shipping|delivery tracking|(?:real[ -]time )?tracking|AI|notifications?|reviews?|refunds?|availability|listings?|inventory|authentication|admin(?:istration)?|billing|payouts?|commissions?|security deposits?|shopping cart|order management|owner approval|instant booking|guest checkout|Stripe|PayPal|API endpoints?|password reset|dark mode|SSO|roles|permissions|moderation)\b/gi,
  ],
  [
    "features",
    /\b(?:healthcare|medical|patient|education|educational|internal analytics|appointment|rental|transport|ride sharing|ride hailing)\b/gi,
    true,
  ],
  ["deliverables", /\b(?:something|some kind of|not sure what)\b/gi, true],
  [
    "budget",
    /\b(?:ballpark(?: estimate| quote)?|rough (?:cost|price|estimate|quote)|preliminary estimate|fixed[ -]price(?: quotation| quote)?|detailed (?:project )?proposal|implementation[ -]ready specification)\b/gi,
  ],
  ["timeline", /\b(?:by |within )?\d+ (?:days?|weeks?|months?)\b/gi],
  [
    "features",
    /\b(?:enquiry only|self.service marketplace|data sources?|patient data|health records|driver matching|dispatch|pickup|delivery|calendar|tenant isolation|single organisation|training data|knowledge base|cancellations?|endpoints?|native development|shared codebase|order fulfilment|buyers and sellers|hosts and guests|owners and renters|search filters)\b/gi,
  ],
  [
    "features",
    /\b(?:cash.on.delivery ordering|subtitles|workouts?(?: tracking)?|progress tracking|community feed|demo booking|book (?:a )?(?:demo|consultation)|google login|sign in with google|order tracking|human escalation|wearable integration)\b/gi,
  ],
  [
    "deliverables",
    /\b(?:pitch deck|presentations?|social media(?: management)?|instagram|tiktok|facebook|branding|packaging|brochures?|templates?|highlight reel|product descriptions?|website copy|blog posts?|shopify|automate|motion graphics|fitness tracker|rentals?|leasing|lease)\b/gi,
  ],
  [
    "deliverables",
    /\b(?:(?:up to|at most|at least|about|approximately|exactly) )?(?:\d+(?:[.,]\d+)*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred)(?:\s*(?:to|[-–])\s*(?:\d+|\w+))?[ -](?:pages?|screens?|videos?|slides?|revisions?|articles?|posts?|products?|words?|minutes?|seconds?|gb|tb|mb|hours?)(?: (?:per |every |a )?(?:day|week|month|monthly|weekly))?\b/gi,
  ],
);
// Accept a single omission or adjacent transposition on longer product terms.
const vocabulary = [
  "website",
  "payments",
  "payment",
  "booking",
  "profiles",
  "android",
  "dashboard",
  "shipping",
  "subscription",
  "marketplace",
  "checkout",
];
function near(word: string, term: string) {
  if (word === term || word.length < 6 || word[0] !== term[0]) return false;
  for (let i = 1; i < term.length; i++) {
    if (
      term.slice(0, i) + term.slice(i + 1) === word ||
      term.slice(0, i - 1) + term[i] + term[i - 1] + term.slice(i + 1) === word
    )
      return true;
  }
  return false;
}
export function localReview(text: string): VerificationResult {
  const items: Candidate[] = [];
  const work = engagements(text);
  const focused = work.some((k) => nonBuild.has(k));
  const build = work.some((k) => !nonBuild.has(k));
  const push = (
    i: number,
    at: number,
    quote: string,
    intent: Candidate["intent"],
    topic: Topic,
    status: Candidate["status"] = "confirmed",
    claim = quote,
  ) => {
    items.push({
      id: "local-" + items.length,
      lineId: i + 1,
      offset: at,
      quote,
      claim,
      intent,
      topic,
      status,
      reason:
        status === "confirmed"
          ? "Requested " + intent
          : "Check the requested scope",
    });
  };
  text.split(/\r\n?|\n/).forEach((raw, i) => {
    const line = raw.split(injection)[0];
    const spans = patterns.flatMap(([topic, re, vague]) =>
      Array.from(line.matchAll(re), (m) => ({
        topic,
        quote: m[0],
        at: m.index!,
        vague,
      })),
    );
    const segments = clauses(line);
    const replacement =
      /\b(?:initially|originally|previously)\b[^.!?;]*?\b(\d+|\w+) (pages?|screens?|videos?|slides?|revisions?)\b[, ]+(?:but )?(?:now|instead|actually) (?:only )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(
        line,
      );
    if (replacement) {
      const first = replacement[1] + " " + replacement[2];
      const offset =
        replacement.index + replacement[0].lastIndexOf(replacement[3]);
      const prior = replacement.index + replacement[0].indexOf(first);
      for (const span of spans)
        if (span.at === prior && span.quote === first) span.vague = true;
      push(i, prior, first, "context", "deliverables", "excluded");
      items[items.length - 1].phase = "superseded";
      if (!spans.some((s) => s.at === offset))
        push(
          i,
          offset,
          replacement[3],
          "requirement",
          "deliverables",
          "confirmed",
          replacement[3] + " " + replacement[2],
        );
    }
    for (const { quote, at } of segments) {
      if (/^(?:we |i )?(?:already have|currently use)\b/i.test(quote)) continue;
      const job = work.find((k) => nonBuild.has(k) && services[k].test(quote));
      const defect = job === "repair" || job === "performance";
      if (
        job &&
        !/\b(?:already have|previously had|will provide|will send)\b/i.test(
          quote,
        ) &&
        !courtesy.test(quote) &&
        !commercial.test(quote) &&
        !/^no\b/i.test(quote)
      ) {
        push(
          i,
          at,
          quote,
          defect ? "defect" : "service",
          "deliverables",
          defect && !/\b(fix|repair|improve|optimize|debug)\b/i.test(quote)
            ? "unclear"
            : "confirmed",
        );
      }
      // Capture open vocabulary lists under an explicit request verb.
      const lead =
        /\b(?:need|want|include|support|add|build|implement|must have|should have|require|features include|just)\s+(?!to\b)/i.exec(
          quote,
        );
      if (!lead || commercial.test(quote) || courtesy.test(quote) || job)
        continue;
      const base = lead.index + lead[0].length;
      for (const m of quote.slice(base).matchAll(/[^,]+/g)) {
        let pos = base + m.index!;
        for (const piece of m[0].split(/\b(?:and|with|plus)\b/i)) {
          const start = quote.indexOf(piece, pos);
          pos = start + piece.length;
          const token = piece.trim().replace(/^(?:a |an |the )/i, "");
          const offset = at + start + piece.indexOf(token);
          if (
            !token ||
            token.length > 80 ||
            !/[a-z]/i.test(token) ||
            /^(?:a|an|the|it|this|that|both|you|we|some|anything|help|project|something|not|no|maybe|if|our|your)\b/i.test(
              token,
            ) ||
            background.test(token) ||
            reference.test(token)
          )
            continue;
          if (spans.some((s) => s.at >= offset && s.at < offset + token.length))
            continue;
          push(
            i,
            offset,
            token,
            "requirement",
            /build|create/i.test(lead[0]) ? "deliverables" : "features",
            /^(?:do|should|could|can) we/i.test(quote)
              ? "unclear"
              : "confirmed",
          );
        }
      }
    }
    for (const m of line.matchAll(/\b[a-z]{6,15}\b/gi)) {
      const term = vocabulary.find((t) => near(m[0].toLowerCase(), t));
      if (term && !spans.some((s) => s.at === m.index))
        spans.push({
          topic: /website|dashboard|marketplace|android/.test(term)
            ? "deliverables"
            : "features",
          quote: m[0],
          at: m.index!,
          vague: false,
        });
    }
    for (const { topic, quote, at, vague } of spans) {
      if (
        replacement &&
        at >= replacement.index &&
        at < replacement.index + replacement[0].lastIndexOf(replacement[3]) &&
        quote.endsWith(replacement[2])
      )
        continue;
      const segment = segments.find(
        (s) => s.at <= at && at < s.at + s.quote.length,
      );
      const phrase = segment?.quote || line;
      const compare = reference.test(quote);
      if (
        topic === "content" &&
        (!materials.test(quote) ||
          commercial.test(quote) ||
          /portfolio|invoice|availability/i.test(quote))
      )
        continue;
      if (
        topic === "timeline" &&
        commercial.test(phrase) &&
        !/launch|deliver|finish|complete/i.test(phrase)
      )
        continue;
      if (
        /^(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:minutes?|seconds?|hours?)$/i.test(
          quote,
        ) &&
        /raw|final|footage/i.test(phrase)
      ) {
        push(i, segment?.at ?? at, phrase, "constraint", "deliverables");
        continue;
      }
      if (
        quote.toLowerCase() === "tracking" &&
        /\b(?:order|progress) $/i.test(line.slice(0, at))
      )
        continue;
      if (
        !compare &&
        spans.some(
          (s) =>
            reference.test(s.quote) && at >= s.at && at < s.at + s.quote.length,
        )
      )
        continue;
      if (/^like /i.test(quote) && /[-‑]$/.test(line.slice(0, at))) continue;
      const object = topic === "features" || topic === "deliverables";
      if (
        object &&
        !compare &&
        (((topic === "features" || topic === "deliverables") &&
          /\b(?:send|provide|supply)\b/i.test(phrase) &&
          materials.test(phrase) &&
          materials.test(quote)) ||
          (background.test(phrase) &&
            !/\b(?:need|build|add|include|fix|redesign|create)\b/i.test(
              phrase,
            )) ||
          (focused &&
            (!build ||
              work.some((k) => nonBuild.has(k) && services[k].test(phrase))) &&
            /^(?:website|app|site|web app|saas|dashboard|store|checkout|admin|login|payment|booking|portfolio|api|backend|search)$/i.test(
              quote,
            )) ||
          (/\b(?:portfolio|availability)\b/i.test(quote) &&
            /\b(?:send|provide|share)\b/i.test(phrase)))
      )
        continue;
      if (
        object &&
        items.some(
          (x) =>
            x.intent === "service" && x.lineId === i + 1 && x.quote === quote,
        )
      )
        continue;
      if (/standard.*order/i.test(quote) && /\b(pickup|delivery)\b/i.test(text))
        continue;
      if (
        /^(must|should|need to|ability to|allow users to|enable users to) /i.test(
          quote,
        ) &&
        spans.some((s) => s.at > at && s.at < at + quote.length)
      )
        continue;
      const prefix =
        line
          .slice(0, at)
          .split(/[.!?;]/)
          .pop() || "";
      if (/(?:like|similar to)\s*$/i.test(prefix) && !vague) continue;
      if (
        spans.some(
          (s) =>
            s.at <= at &&
            s.at + s.quote.length >= at + quote.length &&
            s.quote.length > quote.length &&
            s.topic === topic &&
            !!s.vague === !!vague &&
            !/^(must|should|allow|enable|need to)/i.test(s.quote),
        )
      )
        continue;
      const question =
        /^\s*(?:do we|should we|could we|can we|what if|is it possible)\b/i.test(
          prefix,
        );
      const status =
        vague || question || /^(?:like|similar to)\b/i.test(quote)
          ? "unclear"
          : "confirmed";
      items.push({
        offset: at,
        intent: compare
          ? "reference"
          : topic === "content"
            ? "responsibility"
            : topic === "budget" && commercial.test(quote)
              ? "commercial"
              : object
                ? "requirement"
                : "constraint",
        id: "local-" + items.length,
        lineId: i + 1,
        quote,
        claim: quote,
        topic,
        status,
        reason:
          status === "unclear"
            ? "Clarify the intended scope"
            : "Explicit wording in request",
      });
    }
  });
  return { ...verifyFindings(text, items), source: text };
}

// Reconcile only explicit, independently verified scope. Semantic details stay attached
// to the model finding, and excluded or tentative matches cannot be promoted.
export function reconcile(
  text: string,
  candidates: Candidate[],
): VerificationResult {
  const verified = verifyFindings(text, candidates);
  const local = localReview(text);
  for (const f of local.findings) {
    const overlap = verified.findings.filter(
      (v) => v.start < f.end && v.end > f.start,
    );
    if (overlap.length) {
      if (
        f.intent === "service" &&
        !overlap.some((v) => v.start === f.start && v.end === f.end) &&
        overlap.every((v) => v.support === "uncertain")
      )
        verified.findings.push(f);
      for (const v of overlap) {
        if (
          f.status === "unclear" &&
          f.start === v.start &&
          f.end === v.end &&
          v.status === "confirmed" &&
          f.phase === "conditional"
        ) {
          v.status = "unclear";
          v.phase = f.phase;
          v.reason = f.reason;
        }
        if (f.status === "excluded" && v.start >= f.start && v.end <= f.end) {
          v.status = "excluded";
          v.reason = f.reason;
        }
      }
      continue;
    }
    if (
      verified.blockedClaims.some(
        (v) => v.lineId === f.lineId && v.quote === f.quote,
      )
    )
      continue;
    if (
      f.status === "excluded" ||
      f.intent === "service" ||
      f.intent === "defect" ||
      f.intent === "reference" ||
      /^(?:ios|android|mvp|user profiles?|payments?|ballpark|fixed.price|rough estimate)\b/i.test(
        f.quote,
      )
    )
      verified.findings.push(f);
  }
  return {
    ...verified,
    source: text,
    partial: verified.blockedClaims.length > 0 || candidates.length >= 80,
  };
}
