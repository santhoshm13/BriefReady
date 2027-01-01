import { flexibleDeadline, guestAccess } from "../analysis/qualifiers.ts";
import type { Topic } from "@/lib/contracts";
import {
  ask,
  fulfilment,
  fulfilmentTerms,
  hosting,
  missingPrompt,
  pageScope,
  revisionLimit,
  type Context,
  type Prompt,
} from "./questions.ts";

export interface Fact {
  id: string;
  topic: Topic;
  text: string;
  origin: "source" | "user";
  status: "confirmed" | "unclear" | "excluded";
}

export interface Issue {
  key: string;
  topic: Topic;
  label: string;
  reason: string;
  prompt: Prompt;
  hold: string[];
  excludedId?: string;
}

export function normalize(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");
}

const numbers = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
function counts(text: string, unit: string) {
  const regex = new RegExp("\\b(\\d+|" + numbers.join("|") + ")[ -]+" + unit + "s?\\b", "gi");
  return Array.from(text.matchAll(regex), (match) => {
    const n = numbers.indexOf(match[1].toLowerCase());
    const count = n < 0 ? Number(match[1]) : n;
    return count + " " + unit + (count === 1 ? "" : "s");
  });
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const calendarDate =
  /\b(?:\d{4}-\d\d-\d\d|\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4})\b/gi;
export function hasDate(text: string) {
  return Boolean(text.match(calendarDate));
}

export function concreteChoice(key: string, answer: string) {
  if (key === "conflict-date") return hasDate(answer);
  if (key === "conflict-budget") return /\d/.test(answer);
  if (/^conflict-(page|revision|screen)$/.test(key))
    return (
      /\b\d+\b/.test(answer) ||
      answer
        .toLowerCase()
        .split(/[\s-]+/)
        .some((word) => numbers.includes(word))
    );
  return true;
}

function valueKey(value: string) {
  const normalized = normalize(value).replace(/,/g, "")
    .replace(/^(\d+(?:\.\d+)?k?)\s*(inr|usd|eur|gbp)$/, "$2$1");
  const amount = normalized.match(/^(₹|\$|€|£|inr|usd|eur|gbp)\s*(\d+(?:\.\d+)?)(k)?$/);
  if (amount) {
    const units: Record<string, string> = { "₹": "inr", $: "usd", "€": "eur", "£": "gbp" };
    return (units[amount[1]] ?? amount[1]) + Number(amount[2]) * (amount[3] ? 1000 : 1);
  }
  const parts = normalized.split(" ");
  if (parts.length === 3) {
    const month = months.findIndex((m) => (parts[0] + parts[1]).includes(m));
    const day = Number(parts[0]) || Number(parts[1]);
    if (month >= 0 && day)
      return [parts[2], String(month + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
  }
  return normalized;
}

export function subject(text: string) {
  return normalize(text)
    .replace(
      /^(?:(?:we |i )?(?:do not need|don['’]t need|need|want)|no|without|exclude|include|add|enable|support|defer) /,
      "",
    )
    .replace(/ (?:yet|later|at launch|in phase (?:two|2)|(?:is |are )?not required)$/, "")
    .replace(/^(?:(?:we |i )?(?:don't|do not) (?:include|want|add)|please (?:add|include)|must have) /, "")
    .replace(/^(?:a|an|the) /, "")
    .replace(/ (?:required|needed|for now|at present)$/, "")
    .replace(/^(?:online )?payments?$/, "payments")
    .replace(/^(?:user )?(?:log[- ]?in|sign[- ]?in)$/, "login");
}

// A narrower requested payment method can contradict a blanket exclusion,
// but rejecting one method does not reject every payment option.
function overlapsScope(negative: string, positive: string) {
  if (subject(negative) === subject(positive)) return true;
  if (/\b(?:online |digital )?payments?\b/i.test(negative) &&
      !/\b(?:card|cash|upi|paypal|offline|bank|recurring|stripe)\b/i.test(negative) &&
      /\b(?:upi|paypal|stripe|razorpay|paytm|payu|cashfree|adyen|braintree|phonepe|apple pay|google pay|(?:credit|debit) cards?)\b/i.test(positive))
    return true;
  if (/\b(?:third[- ]party|external|outside) (?:apis?|services?|integrations?)\b/i.test(negative) &&
      /\b(?:gemini|openai|anthropic|stripe|razorpay|paypal|twilio|google maps|external api|third[- ]party api)\b/i.test(positive) &&
      !/\b(?:like|similar to|reference|self-hosted)\b/i.test(positive)) return true;
  const screen = /\b(?:dashboard|panel|console)\b/i;
  const role = (s: string) => s.toLowerCase().match(/\b(admin|administrator|administrative|seller|buyer|vendor|merchant|customer|user|client|staff|student|teacher|driver|partner|manager|owner|patient|doctor)s?\b/)?.[1].replace(/^admin.*$/, "admin");
  return screen.test(negative) && screen.test(positive) &&
    !!role(negative) && role(negative) === role(positive);
}

export function findConflicts(facts: Fact[], quotes = new Map<string, string>()): Issue[] {
  const issues: Issue[] = [];
  const active = facts.filter((f) => f.status !== "excluded");
  const excluded = facts.filter((f) => f.status === "excluded");
  const evidence = (f: Fact) => f.origin === "source" ? quotes.get(f.id) ?? f.text : f.text;
  const guests = active.filter(f => guestAccess.test(evidence(f)));
  const mandatory = active.filter(f => !guests.includes(f) &&
    /\b(?:log[- ]?in|sign[- ]?in|authentication|account|register)\b/i.test(evidence(f)) &&
    /\b(?:compulsory|mandatory|required|must|require)\b/i.test(evidence(f)) &&
    !/\b(?:admins?|sellers?|staff|optional|after checkout|order history|view history|manage profiles?|save addresses)\b/i.test(evidence(f)));
  if (guests.length && mandatory.length) {
    issues.push({key:"conflict-access", topic:"features", label:"Guest access and required sign-in",
      hold:[...guests,...mandatory].map(f => f.id),
      reason:"Guest access and mandatory sign-in may apply to the same action.",
      prompt:ask(0,"Which actions require an account?", "Allow guest access", "Require login", "Specify per action")});
  }
  const timing = active.filter(f => f.topic === "timeline");
  const flexible = timing.filter(f => flexibleDeadline.test(evidence(f)));
  const dated = timing.filter(f =>
    /\b(?:before|by|within|due|until|on)\s+(?:next |this )?(?:\d+|(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|week|month)\b/i.test(evidence(f)) ||
    hasDate(evidence(f)));
  if (flexible.length && dated.length) {
    issues.push({
      key: "conflict-deadline", topic: "timeline", label: "Delivery deadline",
      hold: [...new Set([...flexible, ...dated].map(f => f.id))],
      reason: "A delivery target is given alongside a flexible or unset deadline.",
      prompt: ask(0, "Is the delivery target required or flexible?", "Flexible timeline", "A fixed date", "A target week"),
    });
  }
  for (const item of excluded) {
    const clash = active.filter((f) => overlapsScope(item.text, f.text) ||
      (evidence(item) !== evidence(f) && overlapsScope(evidence(item), evidence(f))));
    if (!clash.length) continue;
    issues.push({
      key: "conflict-exclusion-" + item.id,
      label: item.text,
      topic: item.topic,
      hold: clash.map((f) => f.id),
      excludedId: item.id,
      reason: "Conflicting inclusion and exclusion for “" + item.text + "”.",
      prompt: ask(0, "How should we handle “" + item.text + "”?", "Exclude", "Defer", "Review separately"),
    });
  }

  function compare(
    key: string,
    label: string,
    question: string,
    group: Fact[],
    extract: (s: string) => string[],
  ) {
    const values = new Map<string, string>();
    const matches: Fact[] = [];
    for (const f of group) {
      // Never infer a single total from a range or a staged breakdown.
      if (
        /\b(?:between|phase|milestone|range|deposit|instalment|installment)\b|\d\s*(?:to|[-–—])\s*[₹$€£\d]/i.test(
          f.text.replace(calendarDate, "DATE"),
        )
      )
        continue;
      const parts = extract(f.text);
      if (!parts.length) continue;
      matches.push(f);
      for (const part of parts) values.set(valueKey(part), part);
    }
    if (values.size < 2) return;
    const choices = [...values.values()];
    issues.push({
      key: "conflict-" + key,
      topic: matches[0].topic,
      label,
      hold: matches.map((f) => f.id),
      reason: "Conflicting " + label.toLowerCase() + " — " + choices.join(" / ") + ".",
      prompt: ask(
        0,
        question + " (" + choices.join(" or ") + ")",
        choices[0],
        choices[1],
        choices[2] ?? "Propose another value",
      ),
    });
  }
  for (const unit of ["page", "revision", "screen"]) {
    compare(
      unit,
      unit[0].toUpperCase() + unit.slice(1) + " counts",
      "How many " + unit + "s should the initial scope include?",
      active,
      (text) => counts(text, unit),
    );
  }
  compare(
    "budget",
    "Budget amounts",
    "Which budget should we use?",
    active.filter((f) => f.topic === "budget"),
    (text) => text.match(/(?:₹|\$|€|£|\b(?:INR|USD|EUR|GBP)\s*)\s*\d[\d,]*(?:\.\d+)?k?|\b\d[\d,]*(?:\.\d+)?k?\s*(?:INR|USD|EUR|GBP)\b/gi) ?? [],
  );
  compare(
    "date",
    "Delivery dates",
    "Which delivery date should we use?",
    active.filter((f) => f.topic === "timeline"),
    (text) => text.match(calendarDate) ?? [],
  );
  return issues;
}

export function hostingSettled(facts: Fact[]) {
  return facts.some(
    (f) =>
      ["roles", "features", "deliverables"].includes(f.topic) &&
      /\b(host(?:ing|s)?|deploy\w*|publish\w*)\b/i.test(f.text) &&
      (f.status !== "confirmed" ||
        /\b(client|builder|developer|freelancer|designer|agency|hosting provider|you|we|i|my|our|their team)\b/i.test(f.text)),
  );
}

export function dependencies(facts: Fact[], ctx: Context): Issue[] {
  const issues: Issue[] = [];
  const active = facts.filter((f) => f.status !== "excluded");
  const scope = active.map((f) => f.text).join("\n");
  const all = facts.map((f) => f.text).join("\n");
  const content = active
    .filter((f) => f.topic === "content")
    .map((f) => f.text)
    .join("\n");
  const features = active.filter((f) => f.topic === "features");
  const urgent = active.some(
    (f) =>
      f.topic === "timeline" &&
      /\b(today|tomorrow|overnight|(?:24|48|72)[ -]hours?|(?:one|two|three|[123])[ -]days?)\b/i.test(f.text),
  );
  const work = active
    .filter((f) => f.status === "confirmed" && ["features", "deliverables"].includes(f.topic))
    .map((f) => f.text)
    .join("\n");
  const complex =
    work.match(/\b(login|subscriptions?|payments?|checkout|booking|authentication|integrations?|dashboards?|(?:live|real[ -]time) tracking|notifications?|chatbots?)\b/gi) ?? [];
  function add(key: string, topic: Topic, label: string, reason: string, prompt: Prompt) {
    issues.push({ key, topic, label, reason, prompt, hold: [] });
  }
  if (/\b(?:help|assist(?:ance)?|support) (?:with|on|for) (?:the |our |remaining )*(?:content|copy|text|images?|photos?)\b/i.test(content) &&
      !/\b(?:we|i|client|you|agency|designer|developer) (?:will )?(?:supply|provide|write|create|edit)\b/i.test(content)) {
    add("content-division", "content", "Content responsibilities",
      "Content help was requested, but the division of work is unspecified.",
      ask(5, "Who supplies the content and what help is needed?", "Client supplies drafts for editing", "Builder creates the content", "Agree item by item"));
  }
  if (/\bmarketplace|multi[- ]vendor\b/i.test(work) && /\b(?:products?|inventory|goods)\b/i.test(work)) {
    if (!/\b(?:commission|settlement|payouts?)\b/i.test(all))
      add("seller-settlement", "budget", "Commission and settlement", "Seller fees and payout timing affect payment routing.",
        ask(3, "How are sellers paid and who retains fees?", "Direct payments to sellers", "Platform collects and settles", "Agree a payout schedule"));
    if (!/\b(?:shipping|delivery|pickup|downloads?|digital goods)\b/i.test(all))
      add("seller-shipping", "roles", "Shipping responsibility", "Confirm whether products require shipping and who arranges it.",
        ask(6, "Who handles shipping?", "Each seller", "The platform", "No shipping needed"));
  }
  const delivery = /\b(?:home delivery|ship(?:ping)? to|deliver to|doorstep delivery)\b/i.test(scope);
  if (delivery && facts.some(f => f.status === "excluded" && /\b(?:shipping |delivery )?address(?:es)?\b/i.test(f.text)))
    add("address-method", "features", "Delivery address", "Delivery needs a destination, but address collection is excluded.",
      ask(1, "How will orders reach customers without collecting addresses?", "Pickup only", "Use an existing address book", "Arrange by phone"));
  if(/\bunlimited (?:changes|revisions?|rounds?)\b/i.test(scope))
    add("unlimited-revisions","acceptance","Unbounded revisions","Unlimited changes can extend the work beyond the estimate.",
      ask(1,"What boundary should apply to revisions?","Two rounds","A fixed review window","Bill additional rounds separately"));
  const large = /\b(?:[2-9]\d|\d{3,}|twenty|fifty|hundred)[ -]+(?:pages?|screens?|slides?)\b/i.test(work);
  if (urgent && (large || new Set(complex.map(normalize)).size >= 2)) {
    add(
      "schedule",
      "timeline",
      "Launch feasibility",
      "Schedule risk — check the requested scope against the short timeline.",
      ask(
        1,
        "What can flex if the full scope needs more time?",
        "Reduce first release",
        "Move deadline",
        "Review effort together",
      ),
    );
  }
  if (
    ctx.orders &&
    !features.some(
      (f) =>
        // Confirmed ordering alone does not specify how customers receive it.
        fulfilmentTerms.test(f.status === "confirmed" ? f.text.replace(/\bstandard online ordering\b/gi, "") : f.text)
        || /\b(delivery|shipping|collection|deliver orders)\b/i.test(f.text),
    )
  ) {
    const excluded = facts
      .filter((f) => f.status === "excluded")
      .map((f) => f.text)
      .join("\n");
    const options = ["Pickup", "Delivery", "Shipping", "Collection point", "Local courier"].filter(
      (option) => !normalize(excluded).includes(normalize(option)),
    );
    if (!/fulfil+ment/i.test(excluded)) {
      add(
        "fulfilment",
        "features",
        "Fulfilment method",
        "Ordering needs a way for customers to receive orders.",
        options.length === 5
          ? fulfilment
          : ask(
              2,
              fulfilment.question,
              options[0] ?? "Custom method",
              options[1] ?? "Discuss alternatives",
              options[2] ?? "Defer ordering",
            ),
      );
    }
  }
  const provider =
    /\b(stripe|razorpay|paypal|square payments|paytm|payu|cashfree|adyen|braintree|phonepe|existing (?:payment )?(?:gateway|processor|provider))\b/i;
  const paymentDecision = facts.some(
    (f) =>
      (f.topic === "features" || f.topic === "roles") &&
      ((f.status !== "excluded" && provider.test(f.text)) ||
        (f.status !== "confirmed" && /\b(?:gateway|payment (?:provider|processor))\b/i.test(f.text))),
  );
  if (
    /\b(?:(?:online|card|digital|credit card|upi|recurring) payments?|payment (?:gateway|processing|integration)|accept payments?|recurring billing|paid subscriptions?)\b/i.test(work) &&
    !paymentDecision
  ) {
    const exclusions = facts
      .filter((f) => f.status === "excluded")
      .map((f) => normalize(f.text))
      .join(" ");
    const choices = ["Stripe", "Razorpay", "PayPal", "Cashfree"].filter(
      (name) => !exclusions.includes(name.toLowerCase()),
    );
    add(
      "payment-provider",
      "features",
      "Payment provider",
      "The payment provider determines which checkout integration to quote.",
      ask(
        2,
        "Which payment provider should checkout use?",
        "Existing provider",
        choices[0] ?? "Bank gateway",
        choices[1] ?? "Hosted payment link",
      ),
    );
  }
  const billing = active.filter(f => f.status === "confirmed" && f.topic === "features" &&
    /\b(recurring (?:payments?|billing)|paid subscriptions?|subscription billing)\b/i.test(f.text));
  if (billing.length && !active.some(f => f.topic === "features" &&
    /\b(billing (?:cycle|frequency|interval)|monthly|quarterly|annually|annual|yearly|weekly|every (?:\d+ )?(?:days?|weeks?|months?|years?))\b/i.test(f.text))) {
    add("billing-cycle", "features", "Billing cycle",
      "The renewal interval determines how to configure recurring charges.",
      ask(3, "How often should subscribers be charged?", "Monthly", "Quarterly", "Annually"));
  }
  const maintenance = active.filter(f => f.status === "confirmed" &&
    /\b(maintenance|post[- ]launch support|ongoing support|support after launch)\b/i.test(f.text));
  if (maintenance.length) {
    if (!maintenance.some(f => /\b(?:client|developer|builder|freelancer|agency|you|we|i|our team|vendor)\b(?! (?:needs?|wants?|requests?|requires?)\b)/i.test(f.text))) {
      add("maintenance-owner", "roles", "Maintenance owner",
        "Post-launch work needs an agreed owner.",
        ask(6, "Who will handle maintenance after launch?", "Client", "Builder", "Third party"));
    }
    if (!maintenance.some(f => /\b(?:(?:\d+|one|two|three|six|twelve|a) (?:days?|weeks?|months?|years?)|indefinite|retainer|as needed|month to month)\b/i.test(f.text))) {
      add("maintenance-term", "roles", "Maintenance period",
        "The length of support affects the estimate.",
        ask(6, "How long should post-launch support last?", "30 days", "Three months", "Separate retainer"));
    }
  }
  if (ctx.web && !hostingSettled(facts)) {
    add(
      "hosting",
      "roles",
      "Hosting and deployment",
      "Site delivery needs a hosting and deployment owner.",
      hosting,
    );
  }
  if (
    ctx.web &&
    /\b(photos?|images?)\b/i.test(content) &&
    !facts.some(
      (f) =>
        (f.topic === "content" || f.status === "excluded") &&
        /\b(copy|copywriting|text|words|written content)\b/i.test(f.text),
    )
  ) {
    add(
      "copy",
      "content",
      "Website copy",
      "Image ownership does not settle who writes the copy.",
      ask(5, "Who will supply the website copy?", "Client", "Builder", "Shared"),
    );
  }
  const vagueSite =
    ctx.web &&
    !/\b(pages?|screens?|sitemap|portfolio)\b/i.test(scope) &&
    !features.some((f) => f.status === "confirmed" && f.origin === "source");
  if (vagueSite) {
    add("page-scope", "deliverables", "Pages for launch", "The site structure is still open.", pageScope);
  }
  if (
    ctx.web &&
    features.length &&
    features.every((f) => /\b(modern|style|look|aesthetic|visual direction)\b/i.test(f.text))
  ) {
    add(
      "core-actions",
      "features",
      "Core features",
      "A visual style does not define what visitors can do.",
      missingPrompt("features", ctx),
    );
  }
  if (
    (ctx.logo || /\b(design|modern|style)\b/i.test(scope)) &&
    !/\b(revisions?|rounds?|changes)\b/i.test(all)
  ) {
    add("revisions", "acceptance", "Revision limit", "The number of revision rounds is open.", revisionLimit);
  }
  return issues;
}

// Run after fulfilment decisions so choosing delivery takes effect in the same review.
export function deliveryQuestions(facts: Fact[], ctx: Context): Issue[] {
  const logistics = facts.filter((f) => ["features", "deliverables", "roles", "budget"].includes(f.topic));
  const confirmed = logistics
    .filter((f) => f.status === "confirmed")
    .map((f) => f.text)
    .join("\n");
  const delivery =
    /\b(home delivery|local delivery|shipping|deliver orders|delivery service)\b/i.test(confirmed) ||
    (ctx.orders && /\b(delivery(?! (?:date|deadline|time))|fulfil+ment(?: method| details)? — both)\b/i.test(confirmed));
  if (!delivery || /\bpick[- ]?up only\b/i.test(confirmed)) return [];
  const known = logistics.filter(f => f.status !== "excluded").map((f) => f.text).join("\n");
  const issues: Issue[] = [];
  if (
    !/\b(?:delivery|shipping) (?:areas?|zones?|radius|regions?|coverage|within|across|in|to)\b|\b(?:nationwide|worldwide|local only)\b|\d+\s*(?:km|miles?)\b/i.test(
      known,
    )
  ) {
    issues.push({
      key: "delivery-area",
      topic: "features",
      label: "Delivery area",
      hold: [],
      reason: "Delivery coverage determines which addresses checkout can accept.",
      prompt: ask(
        3,
        "Where should customers be able to receive orders?",
        "Local area only",
        "Selected postcodes",
        "Nationwide",
      ),
    });
  }
  if (
    !/\b(?:free (?:delivery|shipping)|(?:delivery|shipping) (?:fees?|rates?|charges?|costs?|is free|pricing)|flat rate)\b/i.test(
      known,
    )
  ) {
    issues.push({
      key: "delivery-fee",
      topic: "features",
      label: "Delivery charges",
      hold: [],
      reason: "Delivery charges affect the total shown at checkout.",
      prompt: ask(3, "How should delivery charges work?",
        logistics.some(f => f.status === "excluded" && /\bfree (?:delivery|shipping)\b/i.test(f.text))
          ? "By distance" : "Free delivery", "Flat rate", "By delivery zone"),
    });
  }
  return issues;
}
