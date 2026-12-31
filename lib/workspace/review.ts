import type { BuildReview, ClientQuestion, Decision, Finding, Topic } from "../contracts";

export const LIMIT = 5000;
export const topics: Record<Topic, string> = {
  deliverables: "Deliverables",
  features: "Features",
  content: "Content ownership",
  timeline: "Deadline",
  budget: "Budget & constraints",
  roles: "Responsibilities",
  acceptance: "Definition of done",
};
const critical: Topic[] = ["deliverables", "features", "timeline", "content", "budget"];

function countConflict(rows: Pick<Finding, "topic" | "status" | "claim" | "quote">[]) {
  for (const unit of ["page", "screen"]) {
    const counts = new Set<string>();
    for (const f of rows) {
      if (f.topic !== "deliverables" || f.status === "excluded") continue;
      const count = f.claim.match(new RegExp("(\\d+)[ -]+" + unit + "s?\\b", "i"));
      if (count) counts.add(count[1]);
    }
    if (counts.size > 1) return { unit, counts: [...counts] };
  }
}
const prompts: Record<Topic, [string, string, string, string]> = {
  deliverables: [
    "Which deliverables should we include?",
    "One item",
    "A set of items",
    "A phased release",
  ],
  features: [
    "Which features are essential for the first version?",
    "Core functions only",
    "All requested features",
    "No interactive features",
  ],
  timeline: ["When do you need the finished work?", "Within a week", "In 2–3 weeks", "Flexible"],
  budget: ["What budget should we plan for?", "Fixed amount", "A range", "Please estimate"],
  content: ["Who will supply the text and media?", "Client", "Project team", "Shared"],
  roles: ["Who handles final delivery or setup?", "Client", "Project team", "Shared"],
  acceptance: ["How will we agree the work is complete?", "Client approval", "A test checklist", "Both"],
};

function question(f: Pick<Finding, "id" | "topic" | "status" | "claim" | "quote">): ClientQuestion {
  let [question, ...options] = prompts[f.topic];
  if (f.status === "unclear") {
    if (/fulfil|ordering/i.test(f.claim)) {
      question = "How should customers receive their orders?";
      options = ["Pickup", "Delivery", "Both"];
    } else if (f.topic === "timeline") {
      question = "What exact date do you mean by “" + f.quote + "”?";
    } else if (/style|design|modern|minimal/i.test(f.claim + " " + f.quote)) {
      question = "What visual direction do you want for “" + f.quote + "”?";
      options = ["Minimal", "Bold", "Share a reference"];
    } else {
      question = "What should we agree on for “" + f.quote + "”?";
      options = ["Specify now", "Decide later", "Leave out"];
    }
  }
  return {
    findingId: f.id,
    question,
    options: [...options, "Other / exact answer"],
    priority: critical.includes(f.topic) ? "blocker" : "risk",
  };
}

export function applyDecisions(findings: Finding[], decisions: Decision[]) {
  return findings.flatMap((f) => {
    const d = decisions.find((item) => item.findingId === f.id);
    if (d?.action === "dismiss") return [];
    return [
      { ...f, status: d ? ("confirmed" as const) : f.status, claim: d?.answer ?? f.claim, manual: !!d },
    ];
  });
}

// Keep original evidence intact. Every output is derived from the same decisions.
export const buildReview: BuildReview = (verified, decisions) => {
  const allTopics = Object.keys(topics) as Topic[];
  const findings: Finding[] = [...verified.findings];
  for (const topic of allTopics) {
    if (!findings.some((f) => f.topic === topic))
      findings.push({
        id: "missing-" + topic,
        topic,
        status: "missing",
        claim: topics[topic],
        reason: "Not mentioned in the request.",
        lineId: null,
        quote: null,
        start: null,
        end: null,
      });
  }
  const conflict = countConflict(applyDecisions(findings, decisions));
  if (conflict) {
    const pattern = new RegExp("\\d+[ -]+" + conflict.unit + "s?\\b", "i");
    for (const f of findings) {
      if (f.status === "confirmed" && f.topic === "deliverables" && pattern.test(f.claim)) {
        const i = findings.indexOf(f);
        findings[i] = {
          ...f,
          status: "unclear",
          reason: "Conflicting counts. Confirm the intended number.",
        };
      }
    }
  }
  const active = applyDecisions(findings, decisions);
  const confirmed = active.filter((f) => f.status === "confirmed");
  const pending = active.filter((f) => f.status === "missing" || f.status === "unclear");
  const warnings: string[] = [];
  if (conflict)
    warnings.push(
      "Conflicting " +
        conflict.unit +
        " counts — " +
        conflict.counts.join(" or ") +
        ". Confirm one and dismiss the other.",
    );
  const blockers = new Set(
    pending.filter((f) => critical.includes(f.topic)).map((f) => topics[f.topic]),
  );
  if (blockers.size) warnings.push("Clarify before quoting — " + [...blockers].join(", ") + ".");
  if (
    active.some(
      (f) => f.topic === "timeline" && /tomorrow|today|asap|tonight/i.test(f.quote || f.claim),
    ) &&
    confirmed.filter((f) => f.topic === "features").length >= 2
  )
    warnings.push("Short timeline for multiple features. Confirm priorities before committing.");
  // Ask about scheduling, obligations and cost before cosmetic preferences.
  const rank: Record<Topic, number> = {
    timeline: 0,
    features: 1,
    budget: 2,
    content: 3,
    deliverables: 4,
    roles: 5,
    acceptance: 6,
  };
  const questions = pending.sort((a, b) => rank[a.topic] - rank[b.topic]).map(question);
  if (conflict) {
    const countIds = pending
      .filter((f) => f.topic === "deliverables" && f.claim.toLowerCase().includes(conflict.unit))
      .map((f) => f.id);
    if (countIds.length) {
      const rest = questions.filter((q) => !countIds.includes(q.findingId));
      questions.splice(
        0,
        questions.length,
        {
          findingId: countIds[0],
          priority: "blocker",
          question: "How many " + conflict.unit + "s should we include?",
          options: [...conflict.counts.slice(0, 3), "Other / exact answer"],
        },
        ...rest,
      );
    }
  }
  const checklist = [
    ...new Set(
      confirmed
        .filter((f) => ["deliverables", "features", "roles"].includes(f.topic))
        .map((f) => f.claim + (f.manual ? " (user confirmed)" : "")),
    ),
  ];
  const brief = allTopics
    .map((topic) => {
      const entries = confirmed
        .filter((f) => f.topic === topic)
        .map((f) => f.claim + (f.manual ? " (user confirmed)" : ""));
      for (const f of pending.filter((f) => f.topic === topic)) {
        entries.push(f.status === "missing" ? "To be confirmed" : f.claim + " — to be confirmed");
      }
      return entries.length ? topics[topic] + ": " + entries.join(" · ") : "";
    })
    .filter(Boolean)
    .join("\n");
  return {
    ...verified,
    decisions,
    findings,
    brief,
    checklist,
    warnings,
    questions: questions.slice(0, 7),
    coverage: new Set(active.filter((f) => f.status !== "missing").map((f) => f.topic)).size,
  };
};

export function formatQuestions(questions: ClientQuestion[], email: boolean) {
  const rows = questions.map(
    (q, i) =>
      i +
      1 +
      ". " +
      q.question +
      "\n" +
      q.options.map((o, j) => String.fromCharCode(65 + j) + ") " + o).join(email ? "\n" : " · "),
  );
  return [
    email
      ? "Subject: Confirming the project scope\n\nHi,"
      : "Hi! Can you help clarify the project scope?",
    "These are example choices only. Feel free to suggest another answer.",
    ...rows,
    "Thanks!",
  ].join("\n\n");
}
