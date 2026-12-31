import type {
  AnalysisResult, AnalyzeRequest, Candidate, MissingFinding, VerificationResult,
} from "../../lib/contracts";

export const bakeryRequest: AnalyzeRequest = {
  text: "Build a bakery website with standard online ordering.\nNo online payments yet.",
};

const website: Candidate = {
  id: "site", topic: "deliverables", lineId: 1, quote: "bakery website",
  status: "confirmed", claim: "Bakery website", reason: "Explicit request",
};
const ordering: Candidate = {
  id: "orders", topic: "features", lineId: 1, quote: "online ordering",
  status: "confirmed", claim: "Online ordering", reason: "Explicit request",
};
const fulfilment: Candidate = {
  ...ordering, id: "method", quote: "standard online ordering",
  status: "unclear", claim: "Fulfilment method", reason: "Standard is ambiguous",
};
const payments: Candidate = {
  id: "pay", topic: "features", lineId: 2, quote: "No online payments yet",
  status: "excluded", claim: "Online payments", reason: "Deferred",
};
const unsupported: Candidate = {
  ...website, id: "pages", claim: "5 pages", reason: "Suggested page count",
};

export const bakeryCandidates: Candidate[] = [
  website, ordering, fulfilment, payments, unsupported,
];

export const bakeryVerified: VerificationResult = {
  findings: [website, ordering, fulfilment, payments].map((item) => {
    const start = bakeryRequest.text.indexOf(item.quote);
    return { ...item, start, end: start + item.quote.length };
  }),
  blockedClaims: [{ ...unsupported, blockedReason: "No page count supplied" }],
};

function missing(topic: MissingFinding["topic"], claim: string): MissingFinding {
  return {
    id: topic, topic, claim, status: "missing", reason: "Not specified",
    start: null, end: null, quote: null, lineId: null,
  };
}

export const bakeryResult: AnalysisResult = {
  ...bakeryVerified,
  findings: [
    ...bakeryVerified.findings,
    missing("content", "Content ownership"),
    missing("timeline", "Launch date"),
    missing("budget", "Budget"),
    missing("roles", "Deployment responsibility"),
    missing("acceptance", "Acceptance criteria"),
  ],
  decisions: [],
  coverage: 2,
  warnings: ["Resolve fulfilment, date, content and budget before quoting."],
  checklist: ["Bakery website", "Online ordering"],
  brief: "Bakery website with online ordering. Fulfilment to be confirmed.",
  questions: [
    { findingId: "method", question: "How will customers receive orders?",
      priority: "blocker", options: ["Pickup", "Delivery", "Both", "Other"] },
    { findingId: "timeline", question: "When should the site launch?",
      priority: "blocker", options: ["Within a week", "In a month", "Flexible", "Other"] },
    { findingId: "content", question: "Who supplies text and photos?",
      priority: "blocker", options: ["Client", "Builder", "Shared", "Other"] },
    { findingId: "budget", question: "What budget should we plan for?",
      priority: "blocker", options: ["Fixed cap", "Range", "Need an estimate", "Other"] },
    { findingId: "roles", question: "Who will deploy the site?",
      priority: "risk", options: ["Client", "Builder", "Hosting provider", "Other"] },
    { findingId: "acceptance", question: "How should we verify completion?",
      priority: "risk", options: ["Test order", "Client review", "Both", "Other"] },
  ],
};
