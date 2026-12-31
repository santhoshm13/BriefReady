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
  "twelve",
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
  const normalized = normalize(value).replace(/,/g, "");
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
    .replace(/^(?:online )?payments?$/, "payments")
    .replace(/^(?:user )?(?:log[- ]?in|sign[- ]?in)$/, "login");
}

export function findConflicts(facts: Fact[]): Issue[] {
  const issues: Issue[] = [];
  const active = facts.filter((f) => f.status !== "excluded");
  const excluded = facts.filter((f) => f.status === "excluded");
  for (const item of excluded) {
    const clash = active.filter((f) => subject(f.text) === subject(item.text));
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
          f.text,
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
    (text) => text.match(/(?:₹|\$|€|£|\b(?:INR|USD|EUR|GBP)\s*)\s*\d[\d,]*(?:\.\d+)?[kK]?/gi) ?? [],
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
      /\b(today|tomorrow|overnight|(?:24|48) hours?|(?:one|two|1|2) days?)\b/i.test(f.text),
  );
  const work = active
    .filter((f) => f.status === "confirmed" && ["features", "deliverables"].includes(f.topic))
    .map((f) => f.text)
    .join("\n");
  const complex =
    work.match(/\b(login|subscriptions?|payments?|checkout|booking|authentication|integrations?)\b/gi) ?? [];
  function add(key: string, topic: Topic, label: string, reason: string, prompt: Prompt) {
    issues.push({ key, topic, label, reason, prompt, hold: [] });
  }
  if (urgent && new Set(complex.map(normalize)).size >= 2) {
    add(
      "schedule",
      "timeline",
      "Launch feasibility",
      "Schedule risk — multiple features are requested on a very short timeline.",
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
        fulfilmentTerms.test(f.text) || /\b(delivery|shipping|collection|deliver orders)\b/i.test(f.text),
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
  if (ctx.web && !/\b(host(?:ing|s)?|deploy\w*|publish\w*)\b/i.test(all)) {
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
    !/\b(copy|copywriting|text|words|written content)\b/i.test(all)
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
