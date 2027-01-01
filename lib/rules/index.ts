import type {
  AnalysisResult,
  ClientQuestion,
  Decision,
  Finding,
  MissingFinding,
  Topic,
  VerificationResult,
} from "@/lib/contracts";
import {providerFollowup} from "./guidance.ts";
import { buildBrief, buildChecklist, type Dimension } from "../outputs/index.ts";
import {
  concreteChoice,
  deliveryQuestions,
  dependencies,
  findConflicts,
  hasDate,
  hostingSettled,
  normalize,
  subject,
  type Fact,
} from "./checks.ts";
import {
  clarify,
  context,
  fulfilmentTerms,
  labels,
  missingPrompt,
  relativeTime,
  topics,
  type Prompt,
} from "./questions.ts";

export interface Review extends AnalysisResult {
  quoteGuidance: {
    summary: string;
    steps: { findingId: string; topic: Topic; reason: string; question: string }[];
  };
  dimensions: Dimension[];
  readiness: {
    resolved: number;
    blockers: string[];
    readyToQuote: boolean;
  };
  conflicts: { findingId: string; relatedIds: string[]; reason: string }[];
  /** Additional prompts still affect readiness and move into the next batch after edits. */
  remainingQuestions: ClientQuestion[];
}

/** Replace or undo one answer without mutating a saved draft. */
export function updateDecision(
  decisions: readonly Decision[],
  id: string,
  next: Decision | null,
): Decision[] {
  if (next && next.findingId !== id) throw new Error("Decision and finding IDs must match");
  const rest = decisions.filter((d) => d.findingId !== id);
  return next ? [...rest, next] : rest;
}

const incomplete =
  /^(?:other(?: \(your own answer\))?|to be confirmed|tbc|tbd|unknown|not sure|maybe|propose another value|fixed cap|budget range|range|a fixed date|a target week|a list of pages|one finished item|a set of items|review separately)?$/i;
const negative =
  /^(?:exclude|defer|not required|out of scope|no|later|not applicable|doesn['’]t apply|not needed|no thanks)$|^(?:no |without |exclude |defer |do not (?:include|need) )|\b(?:not required|not needed|phase (?:two|2)|out of scope)$/i;

function validDecision(d: Decision) {
  return (
    d?.action === "dismiss" ||
    (d?.action === "confirm" && typeof d.answer === "string" && !incomplete.test(normalize(d.answer)))
  );
}

function applyAnswer(fact: Fact, decision: Decision): Fact | undefined {
  if (decision.action === "dismiss") return undefined;
  const answer = decision.answer.trim().replace(/\s+/g, " ");
  const include = /^(include now|yes)$/i.test(answer);
  const label =
    fact.status === "unclear" &&
    fact.text !== labels[fact.topic] &&
    fact.topic !== "timeline" &&
    fact.topic !== "budget";
  const isTask = fact.topic === "features" || fact.topic === "deliverables";
  if ((isTask && negative.test(answer)) || /^(?:exclude|defer|out of scope|not required)$/i.test(answer)) {
    return { ...fact, text: fact.text + " — " + answer, origin: "user", status: "excluded" };
  }
  const text = include ? fact.text : label ? fact.text + " — " + answer : answer;
  return { ...fact, origin: "user", status: "confirmed", text };
}

function key(f: Fact) {
  return f.topic + ":" + f.status + ":" + normalize(f.text);
}

function unique(facts: Fact[]) {
  const seen = new Set<string>();
  return facts.filter((f) => {
    if (seen.has(key(f))) return false;
    seen.add(key(f));
    return true;
  });
}

function sourceFact(f: VerificationResult["findings"][number]): Fact {
  const wording = f.claim + " " + f.quote;
  const relative = f.topic === "timeline" && relativeTime.test(wording) && !hasDate(wording);
  return {
    id: f.id,
    topic: f.topic,
    origin: "source",
    text: f.claim,
    status: relative && f.status === "confirmed" ? "unclear" : f.status,
  };
}

/** Always replay against the original verification result, never a previous review. */
export function buildReview(verified: VerificationResult, decisions: readonly Decision[] = [],
  insights?: AnalysisResult["insights"]): Review {
  const findings: Finding[] = verified.findings.map((f) => ({ ...f }));
  const blockedClaims = verified.blockedClaims.map((f) => ({ ...f }));
  const used = new Set([...findings, ...blockedClaims].map((f) => f.id));
  const source = verified.findings.map(sourceFact);
  const mentioned = new Set(source.map((f) => f.topic));
  const excluded = source.filter((f) => f.status === "excluded");
  const answers = new Map<string, Decision>();
  // Repeated source mentions share a decision, even if edited via the second quotation.
  const aliases = new Map<string, string>();
  const canonical = new Map<string, string>();
  for (const f of source) {
    const id = canonical.get(key(f)) ?? f.id;
    canonical.set(key(f), id);
    aliases.set(f.id, id);
  }
  for (const d of decisions) {
    if (!validDecision(d)) continue;
    const findingId = aliases.get(d.findingId) ?? d.findingId;
    answers.set(findingId, { ...d, findingId });
  }
  const applied: Decision[] = [];
  const dismissed = new Set<Topic>();
  const pending = new Map<string, Prompt>();
  const warnings: string[] = [];
  const conflicts: Review["conflicts"] = [];
  const facts: Fact[] = [];
  const held = new Set<string>();
  const current = () => unique(facts.filter((f) => !held.has(f.id)));
  const getContext = () =>
    context(
      current()
        .filter((f) => f.status !== "excluded" && ["deliverables", "features"].includes(f.topic))
        .map((f) => f.text)
        .join("\n"),
    );

  function resolve(fact: Fact, prompt: Prompt, issueKey = "", exclusionConflict = false) {
    const decision = answers.get(fact.id);
    if (!decision || fact.status === "excluded") return false;
    if (decision.action === "confirm") {
      const answer = decision.answer.trim();
      if (exclusionConflict && !/^(exclude|defer)$/i.test(answer)) return false;
      if (/^(yes|include now)$/i.test(answer) && !prompt.options.includes("Include now")) return false;
      if (fact.topic === "timeline" && relativeTime.test(answer) && !hasDate(answer)) return false;
      if (excluded.some((e) => subject(e.text) === subject(answer)) && !exclusionConflict) return false;
      if (/^(?:a|b|c|unsure|undecided|not decided|i don['’]t know)$/i.test(answer)) return false;
      if (
        /^conflict-(page|screen|revision)$/.test(issueKey) &&
        (/\b(?:or|maybe|either|between|to)\b|\d\s*[-–/]\s*\d/i.test(answer) || /^-\d/.test(answer))
      )
        return false;
      if (!concreteChoice(issueKey, answer)) return false;
    }
    applied.push(decision);
    const result = applyAnswer(fact, decision);
    if (!result) dismissed.add(fact.topic);
    else if (!exclusionConflict) facts.push(result);
    return true;
  }

  function gap(
    key: string,
    topic: Topic,
    claim: string,
    reason: string,
    prompt: Prompt,
    exclusionConflict = false,
  ) {
    let id = key;
    while (used.has(id)) id = "missing:" + id;
    used.add(id);
    const item: MissingFinding = {
      id,
      topic,
      claim,
      reason,
      status: "missing",
      quote: null,
      lineId: null,
      start: null,
      end: null,
    };
    findings.push(item);
    if (
      !resolve(
        { id, topic, text: claim, origin: "source", status: "unclear" },
        prompt,
        key,
        exclusionConflict,
      )
    )
      pending.set(id, prompt);
    return id;
  }

  const originalContext = context(
    source
      .filter((f) => f.status !== "excluded")
      .map((f) => f.text)
      .join("\n"),
  );
  for (const f of unique(source)) {
    if (!resolve(f, clarify(f.topic, f.text, originalContext))) facts.push(f);
  }
  // Manual items live in decisions so undo/reload never create source evidence.
  for (const [id, d] of answers) {
    if (!id.startsWith("manual:") || used.has(id) || d.action !== "confirm") continue;
    const topic = id.split(":")[1] as Topic;
    if (!topics.includes(topic) || d.answer.length > 500 || negative.test(d.answer.trim())) continue;
    if (facts.some(f=>f.topic===topic && normalize(f.text)===normalize(d.answer))) continue;
    gap(id, topic, labels[topic], "Added by you", missingPrompt(topic, getContext()));
    if (pending.delete(id)) findings.pop();
  }
  if (!mentioned.size)
    warnings.push("No verified project details yet. Please describe what you want to build or design.");
  else {
    for (const topic of topics) {
      if (mentioned.has(topic) || facts.some(f => f.topic === topic && f.id.startsWith("manual:"))) continue;
      const ctx = getContext();
      if (topic === "roles" && hostingSettled(current())) ctx.web = false;
      const label = topic === "roles" && ctx.web ? "Hosting and deployment" : labels[topic];
      const reason =
        topic === "roles" && ctx.web ? "Hosting and deployment need an owner." : missingReasons[topic];
      gap(topic, topic, label, reason, missingPrompt(topic, ctx));
    }
  }

  const quotes = new Map(verified.findings.map(f => [f.id, f.quote]));
  const clashes = findConflicts(current(), quotes);
  for (const issue of clashes) {
    issue.hold.forEach((id) => held.add(id));
    const id = gap(issue.key, issue.topic, issue.label, issue.reason, issue.prompt, !!issue.excludedId);
    if (!pending.has(id)) continue;
    if (issue.excludedId) held.add(issue.excludedId);
    warnings.push(issue.reason);
    const relatedIds = issue.excludedId ? [...issue.hold, issue.excludedId] : issue.hold;
    conflicts.push({ findingId: id, relatedIds, reason: issue.reason });
  }

  const inactive = new Set<string>();
  // A fulfilment answer is conditional on the order feature still being in scope.
  if (
    !current().some((f) => f.status === "confirmed" && /\b(orders?|ordering)\b/i.test(f.text)) &&
    source.some((f) => f.status === "confirmed" && /\b(orders?|ordering)\b/i.test(f.text))
  ) {
    for (const f of source) {
      if (f.status === "unclear" && fulfilmentTerms.test(f.text)) {
        held.add(f.id);
        inactive.add(f.id);
      }
    }
  }
  const ctx = getContext();
  for (const issue of dependencies(current(), ctx)) {
    if (issue.key === "hosting" && !mentioned.has("roles")) continue;
    if (issue.key === "page-scope" && clashes.some((c) => c.key === "conflict-page")) continue;
    if (
      issue.key === "fulfilment" &&
      source.some(
        (f) =>
          f.topic === "features" && fulfilmentTerms.test(f.text) && answers.get(f.id)?.action === "dismiss",
      )
    )
      continue;
    const id = gap(issue.key, issue.topic, issue.label, issue.reason, issue.prompt);
    if (pending.has(id)) warnings.push(issue.reason);
  }

  const merchant=providerFollowup(current());
  if(merchant){
    const account=gap("merchant-account","roles","Merchant account","Checkout launch depends on the provider approving the merchant account.",merchant);
    if(facts.some(f=>f.id===account && /setup still required|approval pending|not ready|no account/i.test(f.text))){
      gap("merchant-owner","roles","Account activation owner","A named owner must resolve setup before live payments.",{
        rank:5,priority:"blocker",question:"Who will complete account activation before launch?",
        options:["Client finance team","Business owner","Existing payments team","Other"],
      });
    }
  }
  for (const issue of deliveryQuestions(current(), getContext())) {
    const id = gap(issue.key, issue.topic, issue.label, issue.reason, issue.prompt);
    if (pending.has(id)) warnings.push(issue.reason);
  }
  for (const extra of insights?.gaps ?? []) {
    if (extra.title === "API costs" && source.some(f => f.status === "excluded" &&
      /\b(?:external|third[- ]party) (?:apis?|services?)\b/i.test(f.text))) continue;
    if (extra.parentId && !current().some(f => f.id === extra.parentId && f.status === "confirmed")) continue;
    if ([...pending.values()].some(p => p.question === extra.question)) continue;
    const blocker = extra.priority === "critical" || extra.priority === "high";
    gap(extra.id,extra.topic,extra.title,extra.impact,{
      question:extra.question,rank:blocker ? 7 : 13, priority:blocker ? "blocker" : "risk",options:extraOptions(extra.title),
    });
  }
  const effective = current();
  for (const fact of effective) {
    if (fact.status === "unclear") pending.set(fact.id, clarify(fact.topic, fact.text, ctx));
  }
  const ranked: ClientQuestion[] = [...pending]
    .sort((a, b) => a[1].rank - b[1].rank)
    .map(([findingId, p]) => ({
      findingId,
      question: p.question,
      priority: p.priority,
      options: [...p.options],
    }));

  const dimensions = topics.map((topic): Dimension => {
    const agreed = effective.filter((f) => f.topic === topic && f.status === "confirmed");
    const excluded = effective.filter((f) => f.topic === topic && f.status === "excluded");
    const open = findings.filter((f) => f.topic === topic && pending.has(f.id));
    const resolved = !open.length && (agreed.length > 0 || excluded.length > 0 || dismissed.has(topic));
    const status = resolved
      ? "confirmed"
      : agreed.length
        ? "partial"
        : mentioned.has(topic)
          ? "ambiguous"
          : "missing";
    return {
      topic,
      status,
      resolved,
      dismissed: dismissed.has(topic),
      agreed,
      excluded,
      pending: open.map((f) => f.claim),
    };
  });
  const byId = new Map(findings.map((f) => [f.id, f]));
  const steps = ranked
    .filter((q) => q.priority === "blocker")
    .map(({ findingId, question }) => {
      const finding = byId.get(findingId)!;
      const relative =
        finding.topic === "timeline" &&
        finding.status !== "missing" &&
        relativeTime.test(finding.claim + " " + finding.quote);
      const reason = relative
        ? "A relative deadline needs a calendar date or an agreed flexible window."
        : finding.reason || missingReasons[finding.topic];
      return { findingId, topic: finding.topic, reason, question };
    });
  const blockers = steps.map((step) => step.findingId);
  const checklist = buildChecklist(dimensions);
  const hasDeliverable = dimensions.some((d) => d.topic === "deliverables" && d.agreed.length > 0);
  const readyToQuote = !verified.partial && !blockers.length && hasDeliverable;
  const topicsToResolve = [...new Set(steps.map((step) => labels[step.topic]))];
  const summary = readyToQuote
    ? ranked.length
      ? "Ready to quote. Optional questions remain."
      : "Ready to quote. No open decisions."
    : [
        verified.partial && "Review incomplete evidence in the audit before quoting.",
        !hasDeliverable && "Confirm a deliverable before quoting.",
        steps.length > 0 && "Resolve before quoting — " + topicsToResolve.join(", ") + ".",
      ]
        .filter(Boolean)
        .join(" ");
  if (!readyToQuote && mentioned.size) warnings.push(summary);
  return {
    ...(verified.partial && {partial:true}),
    ...(insights && {insights}),
    quoteGuidance: { summary, steps },
    findings,
    blockedClaims,
    decisions: applied.filter((d) => !inactive.has(d.findingId)),
    coverage: mentioned.size,
    dimensions,
    checklist,
    warnings,
    conflicts,
    questions: ranked.slice(0, 7),
    remainingQuestions: ranked.slice(7),
    brief: buildBrief(dimensions),
    readiness: {
      resolved: dimensions.filter((d) => d.resolved).length,
      blockers,
      readyToQuote,
    },
  };
}

function extraOptions(title:string) {
  const options: Record<string,string[]> = {
    "Source files":["Editable files","Reference files only","No source files"],
    "System access":["Staging access","Read-only repository access","Guided walkthrough"],
    "Reproduction steps":["Screen recording","Written steps and logs","Live walkthrough"],
  };
  return options[title] ? [...options[title],"Other"] : [];
}

const missingReasons: Record<Topic, string> = {
  deliverables: "The estimate needs a defined deliverable.",
  features: "The main functions determine the work to estimate.",
  content: "Who supplies the content affects writing and design effort.",
  timeline: "The delivery window affects scheduling and availability.",
  budget: "A spending limit or permission to propose an estimate sets the pricing approach.",
  roles: "The project needs someone to approve the work.",
  acceptance: "Agree how the finished work will be checked.",
};
