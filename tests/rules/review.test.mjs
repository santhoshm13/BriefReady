import assert from "node:assert/strict";
import test from "node:test";
import { bakeryVerified, bakeryResult } from "../fixtures/bakery.ts";
import { buildReview, updateDecision } from "../../lib/rules/index.ts";
import { formatBrief, formatQuestions } from "../../lib/outputs/index.ts";

const confirm = (findingId, answer) => ({ findingId, action: "confirm", answer });
const dismiss = (findingId) => ({ findingId, action: "dismiss" });
const fixture = (...items) => {
  let start = 0;
  const findings = items.map(([id, topic, claim, status = "confirmed"], i) => {
    const end = start + claim.length;
    const finding = {
      id,
      topic,
      claim,
      quote: claim,
      lineId: i + 1,
      start,
      end,
      status,
      reason: "Test annotation",
    };
    start = end + 1;
    return finding;
  });
  return { findings, blockedClaims: [] };
};
const website = ["site", "deliverables", "Website"];

test("paid subscriptions ask for provider and frequency until answered or removed", () => {
  const v = fixture(website, ["plan","features","Paid subscriptions"]);
  const review = buildReview(v);
  for (const id of ["billing-cycle","payment-provider"]) assert.ok(review.readiness.blockers.includes(id));
  const answers = [confirm("billing-cycle","Monthly"),confirm("payment-provider","Razorpay")];
  const settled = buildReview(v,answers);
  assert.match(settled.brief,/Billing cycle — Monthly/);
  assert.match(settled.checklist.join(" "),/Razorpay/);
  assert.doesNotMatch(buildReview(v,[...answers,dismiss("plan")]).brief,/Monthly|Razorpay/);
  const known = buildReview(fixture(website,["plan","features","Monthly recurring payments via PhonePe"]));
  assert.ok(!known.findings.some(f=>["payment-provider","billing-cycle"].includes(f.id)));
});

test("maintenance needs an owner and term only when in scope", () => {
  const v = fixture(website,["care","features","Ongoing maintenance"],["host","roles","Hosting setup"]);
  const review = buildReview(v);
  assert.ok(review.findings.some(f => f.id==="hosting"));
  for (const id of ["maintenance-owner","maintenance-term"]) assert.ok(review.readiness.blockers.includes(id));
  const answers = [confirm("maintenance-owner","Builder"),confirm("maintenance-term","30 days")];
  assert.match(buildReview(v,answers).brief,/Maintenance period — 30 days/);
  assert.doesNotMatch(buildReview(v,[...answers,dismiss("care")]).brief,/30 days|Builder/);
  for (const item of [["care","roles","Client handles maintenance for six months"],
    ["care","roles","Post-launch support","excluded"]]) {
    assert.ok(!buildReview(fixture(website,item)).findings.some(f => f.id.startsWith("maintenance-")));
  }
});

test("excluding free delivery leaves a charge decision without suggesting free service", () => {
  const review = buildReview(fixture(website,["d","features","Home delivery within 5 km"],
    ["free","features","Free delivery","excluded"]));
  const fee = review.questions.find(q=>q.findingId==="delivery-fee");
  assert.ok(fee && !fee.options.includes("Free delivery"));
  assert.ok(!review.readiness.blockers.includes("delivery-area"));
});

test("payment setup asks only for an unresolved provider and respects exclusions", () => {
  const pay = ["pay", "features", "Online payments"];
  const v = fixture(website, pay, ["no", "features", "Stripe", "excluded"]);
  const r = buildReview(v);
  const provider = r.questions.find((q) => q.findingId === "payment-provider");
  assert.ok(provider && !provider.options.includes("Stripe"));
  assert.deepEqual(r.checklist, ["Website", "Online payments"]);
  assert.ok(
    buildReview(v, [confirm(provider.findingId, "Stripe")]).readiness.blockers.includes(provider.findingId),
  );
  const resolved = buildReview(v, [confirm(provider.findingId, "Razorpay")]);
  assert.match(resolved.brief, /Razorpay \(user supplied\)/);
  assert.ok(!resolved.readiness.blockers.includes(provider.findingId));
  for (const extra of [[pay, ["p", "features", "PayPal"]], [[...pay, "excluded"]], [[...pay, "unclear"]]]) {
    assert.ok(!buildReview(fixture(website, ...extra)).findings.some((f) => f.id === provider.findingId));
  }
});

test("delivery decisions appear immediately and disappear when switched to pickup", () => {
  const delivery = confirm("method", "Delivery");
  const r = buildReview(bakeryVerified, [delivery]);
  for (const id of ["delivery-area", "delivery-fee"]) assert.ok(r.readiness.blockers.includes(id));
  const answers = [confirm("delivery-area", "Chennai"), confirm("delivery-fee", "Free delivery")];
  const settled = buildReview(bakeryVerified, [delivery, ...answers]);
  assert.match(settled.brief, /Chennai/);
  assert.ok(!settled.readiness.blockers.some((id) => id.startsWith("delivery-")));
  const pickup = buildReview(bakeryVerified, [confirm("method", "Pickup only"), ...answers]);
  assert.doesNotMatch(pickup.brief, /Chennai|Free delivery/);
  assert.deepEqual(pickup.decisions, [confirm("method", "Pickup only")]);
});

test("known delivery terms and project delivery dates do not generate shipping questions", () => {
  for (const v of [
    fixture(
      website,
      ["order", "features", "Online ordering"],
      ["d", "features", "Free delivery within 5 km"],
    ),
    fixture(["logo", "deliverables", "Logo"], ["t", "timeline", "Delivery by 15 March 2027"]),
  ])
    assert.ok(!buildReview(v).findings.some((f) => f.id.startsWith("delivery-")));
});

test("hosting and copy questions use ownership evidence, ignoring unrelated wording", () => {
  const v = fixture(
    website,
    ["photos", "content", "I supply photos"],
    ["copy-button", "features", "Copy button"],
    ["owner", "roles", "Client approves the design"],
  );
  const r = buildReview(v);
  assert.ok(r.findings.some((f) => f.id === "hosting"));
  assert.ok(r.readiness.blockers.includes("copy"));
  const known = fixture(
    website,
    ["deployment", "features", "Client hosts the website"],
    ["c", "content", "Client supplies photos and copy"],
  );
  assert.doesNotMatch(formatQuestions(buildReview(known).questions), /hosting|website copy/i);
});

test("guidance covers every blocker in priority order and explains a missing deliverable", () => {
  const v = fixture(
    website,
    ...Array.from({ length: 9 }, (_, i) => ["x" + i, "features", "Option " + i, "unclear"]),
  );
  const r = buildReview(v);
  assert.ok(r.quoteGuidance.steps.length > 7);
  assert.deepEqual(
    r.quoteGuidance.steps.map((s) => s.findingId),
    r.readiness.blockers,
  );
  assert.ok(r.quoteGuidance.steps.every((s) => s.reason && s.question));
  assert.match(buildReview(fixture()).quoteGuidance.summary, /deliverable/);
});

test("contradictory counts and ambiguous dates require actionable answers", () => {
  const v = fixture(
    website,
    ["a", "deliverables", "Three pages"],
    ["b", "deliverables", "5 pages"],
    ["date", "timeline", "Next Friday"],
  );
  for (const answer of ["3 or 5 pages", "-2 pages", "3–5 pages", "Maybe 5 pages", "B"]) {
    const r = buildReview(v, [confirm("conflict-page", answer), confirm("date", "Tomorrow")]);
    assert.equal(r.conflicts.length, 1);
    assert.deepEqual(r.checklist, ["Website"]);
    assert.match(r.quoteGuidance.steps.find((s) => s.findingId === "date").reason, /calendar date/);
  }
  const fixed = buildReview(v, [confirm("conflict-page", "4 pages"), confirm("date", "10 March 2027")]);
  assert.ok(!fixed.quoteGuidance.steps.some((s) => ["date", "conflict-page"].includes(s.findingId)));
});

test("bakery contract, evidence isolation and deterministic ordering", () => {
  const original = structuredClone(bakeryVerified);
  const r = buildReview(bakeryVerified, []);
  assert.deepEqual(r.checklist, bakeryResult.checklist);
  assert.deepEqual(
    r.questions.map((q) => q.findingId),
    bakeryResult.questions.map((q) => q.findingId),
  );
  assert.deepEqual(r.readiness.blockers, ["method", "timeline", "content", "budget"]);
  assert.deepEqual(
    r.dimensions.map((d) => d.status),
    ["confirmed", "partial", "missing", "missing", "missing", "missing", "missing"],
  );
  assert.equal(r.coverage, 2);
  assert.ok(
    r.findings
      .filter((f) => f.status === "missing")
      .every((f) => [f.quote, f.lineId, f.start, f.end].every((v) => v === null)),
  );
  assert.deepEqual(buildReview(bakeryVerified), r);
  r.findings[0].claim = "changed";
  r.blockedClaims[0].claim = "changed";
  r.questions[0].options.pop();
  assert.deepEqual(bakeryVerified, original);
  assert.equal(buildReview(bakeryVerified).questions[0].options.length, 4);
});

test("manual clarification, correction, dismissal and undo recompute every output", () => {
  const first = [confirm("method", "Pickup only")];
  const r = buildReview(bakeryVerified, first);
  assert.match(r.brief, /Pickup only \(user supplied\)/);
  assert.match(r.checklist.join(" "), /Pickup only \(user supplied\)/);
  assert.equal(r.findings.find((f) => f.id === "method").status, "unclear");
  assert.equal(r.readiness.resolved, 2);
  assert.equal(r.coverage, 2);
  assert.ok(!r.questions.some((q) => q.findingId === "method"));
  const edited = updateDecision(first, "method", confirm("method", "Delivery only"));
  assert.equal(first[0].answer, "Pickup only");
  const corrected = buildReview(bakeryVerified, edited);
  assert.doesNotMatch(formatBrief(corrected), /Pickup/i);
  assert.match(formatBrief(corrected), /Delivery only/);
  const hidden = buildReview(bakeryVerified, updateDecision(edited, "method", dismiss("method")));
  assert.deepEqual(hidden.checklist, bakeryResult.checklist);
  assert.ok(!hidden.questions.some((q) => q.findingId === "method"));
  assert.deepEqual(
    buildReview(bakeryVerified, updateDecision(edited, "method", null)),
    buildReview(bakeryVerified),
  );
});

test("unknown, blocked, excluded and empty answers cannot create tasks", () => {
  const r = buildReview(bakeryVerified, [
    confirm("pages", "5 pages"),
    confirm("pay", "Online payments"),
    confirm("stale", "Admin"),
    confirm("method", "   "),
    confirm("timeline", "Other"),
    confirm("budget", "Fixed cap"),
  ]);
  assert.deepEqual(r, buildReview(bakeryVerified));
  assert.doesNotMatch(formatBrief(r), /5 pages/);
});

test("last valid edit wins and an explicit defer stays outside the checklist", () => {
  const r = buildReview(bakeryVerified, [
    confirm("site", "Portfolio"),
    confirm("site", "Bakery store"),
    confirm("orders", "Defer"),
  ]);
  assert.deepEqual(r.checklist, ["Bakery store (user supplied)"]);
  assert.doesNotMatch(r.brief, /Portfolio/);
  assert.match(r.brief, /Online ordering — Defer/);
});

test("all critical answers allow quoting before optional review, coverage remains source-only", () => {
  const decisions = [
    confirm("method", "Pickup"),
    confirm("budget", "₹15,000"),
    confirm("timeline", "1 July 2027"),
    confirm("content", "Client"),
  ];
  const r = buildReview(bakeryVerified, decisions);
  assert.equal(r.coverage, 2);
  assert.deepEqual(r.readiness, { resolved: 5, blockers: [], readyToQuote: true });
  assert.ok(r.questions.every((q) => q.priority === "risk"));
  const complete = buildReview(bakeryVerified, [
    ...decisions,
    confirm("roles", "Hosting provider"),
    dismiss("acceptance"),
  ]);
  assert.equal(complete.readiness.resolved, 7);
  assert.deepEqual(complete.questions, []);
  assert.match(complete.brief, /Not applicable/);
  assert.equal(formatQuestions(complete.questions, "email"), "");
});

test("seven mentions still leave ambiguous timing as a blocker", () => {
  const v = fixture(
    website,
    ["feat", "features", "Form"],
    ["copy", "content", "Client supplies text"],
    ["date", "timeline", "Tomorrow", "unclear"],
    ["cap", "budget", "₹9000"],
    ["host", "roles", "Client hosts"],
    ["done", "acceptance", "Form works"],
  );
  const r = buildReview(v);
  assert.equal(r.coverage, 7);
  assert.equal(r.dimensions[3].status, "ambiguous");
  assert.deepEqual(r.readiness.blockers, ["date"]);
  assert.equal(r.readiness.readyToQuote, false);
});

test("conflicting page counts support a single replacement and safe dismissal", () => {
  const v = fixture(website, ["a", "deliverables", "three pages"], ["b", "deliverables", "5 pages"]);
  const r = buildReview(v);
  assert.deepEqual(r.checklist, ["Website"]);
  const id = r.conflicts[0].findingId;
  const fixed = buildReview(v, [confirm(id, "4 pages")]);
  assert.deepEqual(fixed.conflicts, []);
  assert.match(fixed.checklist.join(" "), /4 pages.*user supplied/);
  assert.doesNotMatch(fixed.brief, /three pages|5 pages/);
  assert.deepEqual(buildReview(v, [dismiss(id)]).checklist, ["Website"]);
  const single = buildReview(v, [dismiss("b")]);
  assert.deepEqual(single.checklist, ["Website", "three pages"]);
});

test("budget and date conflicts are distinct from one range or repeated equivalent amounts", () => {
  const v = fixture(
    website,
    ["a", "budget", "₹9,000"],
    ["b", "budget", "₹10000"],
    ["c", "timeline", "10 March 2027"],
    ["d", "timeline", "15 March 2027"],
  );
  const r = buildReview(v);
  assert.equal(r.conflicts.length, 2);
  assert.doesNotMatch(r.brief, /₹|March/);
  const range = fixture(website, ["a", "budget", "₹8,000–₹9,000"]);
  assert.deepEqual(buildReview(range).conflicts, []);
  const same = fixture(website, ["a", "budget", "₹9,000"], ["b", "budget", "₹9000"]);
  assert.deepEqual(buildReview(same).conflicts, []);
});

test("contradictory inclusion never overrides an explicit exclusion", () => {
  const v = fixture(website, ["yes", "features", "Login"], ["no", "features", "No login", "excluded"]);
  const r = buildReview(v);
  assert.deepEqual(r.conflicts[0].relatedIds, ["yes", "no"]);
  assert.deepEqual(r.checklist, ["Website"]);
  assert.deepEqual(buildReview(v, [confirm(r.conflicts[0].findingId, "Include now")]).checklist, ["Website"]);
});

test("context changes remove stale dependencies and keep IDs distinct", () => {
  const v = fixture(
    ["content", "deliverables", "Bakery website"],
    ["orders", "features", "Online ordering"],
    ["owner", "roles", "Project manager reviews"],
  );
  const r = buildReview(v);
  assert.ok(r.questions.some((q) => /hosting/.test(q.question)));
  assert.ok(r.questions.some((q) => /receive orders/.test(q.question)));
  assert.equal(new Set(r.findings.map((f) => f.id)).size, r.findings.length);
  const next = buildReview(v, [
    confirm("content", "Logo"),
    dismiss("orders"),
    confirm("fulfilment", "Pickup"),
  ]);
  assert.doesNotMatch(formatQuestions(next.questions), /hosting|receive orders/);
  assert.doesNotMatch(next.brief, /Pickup/);
});

test("duplicate evidence stays traceable without repeating a resolved question", () => {
  const v = fixture(website, ["a", "features", "SMS", "unclear"], ["b", "features", "SMS", "unclear"]);
  assert.equal(buildReview(v).questions.filter((q) => /SMS/.test(q.question)).length, 1);
  const r = buildReview(v, [confirm("a", "Include now")]);
  assert.deepEqual(r.checklist, ["Website", "SMS (user supplied)"]);
  assert.doesNotMatch(formatQuestions(r.questions), /SMS/);
  assert.equal(r.findings[2].lineId, 3);
});

test("copy formats label examples, preserve ranking and omit internal data", () => {
  const r = buildReview(bakeryVerified);
  for (const channel of ["whatsapp", "email", "plain"]) {
    const text = formatQuestions(r.questions, channel);
    assert.match(text, /Suggestions.*A\) Pickup.*B\) Delivery.*C\) Both.*Other/);
    assert.ok(text.indexOf("receive orders") < text.indexOf("hosting"));
    assert.doesNotMatch(text, /blockedReason|5 pages|No page count/);
  }
  assert.match(formatQuestions(r.questions, "email"), /^Subject:/);
  assert.match(formatQuestions(r.questions, "whatsapp"), /^\*Project questions\*/);
  assert.match(formatBrief(r, "markdown"), /- \[ \] Bakery website/);
  assert.doesNotMatch(formatBrief(r), /\[ \]/);
});

test("a short first batch keeps every blocker in readiness and refills after an edit", () => {
  const items = Array.from({ length: 10 }, (_, i) => ["item" + i, "features", "Feature " + i, "unclear"]);
  const v = fixture(website, ...items);
  const r = buildReview(v);
  const all = [...r.questions, ...r.remainingQuestions];
  assert.equal(r.questions.length, 7);
  assert.ok(r.remainingQuestions.some((q) => q.priority === "blocker"));
  assert.deepEqual(
    r.readiness.blockers,
    all.filter((q) => q.priority === "blocker").map((q) => q.findingId),
  );
  const next = buildReview(v, [dismiss(r.questions[0].findingId)]);
  assert.deepEqual(next.questions, all.slice(1, 8));
  assert.equal(next.readiness.readyToQuote, false);
  assert.match(formatQuestions(next.questions, "slack"), /this thread/);
});

test("duplicate edits via the later quote are effective and preserve both citations", () => {
  const v = fixture(website, ["a", "features", "Search"], ["b", "features", "Search"]);
  const r = buildReview(v, [confirm("b", "Full-text search")]);
  assert.deepEqual(r.checklist, ["Website", "Full-text search (user supplied)"]);
  assert.deepEqual(r.findings.slice(0, 3), v.findings);
  assert.deepEqual(buildReview(v, r.decisions), r);
});

test("changing the ordering decision removes the original fulfilment follow-up and answer", () => {
  const r = buildReview(bakeryVerified, [confirm("method", "Pickup"), dismiss("orders")]);
  assert.doesNotMatch(r.brief + formatQuestions(r.questions), /pickup|receive orders|fulfilment/i);
  assert.deepEqual(r.checklist, ["Bakery website"]);
  assert.ok(!r.decisions.some((d) => d.findingId === "method"));
});

test("vague design leaves page and function choices open, logos avoid web choices", () => {
  const r = buildReview(fixture(website, ["look", "features", "modern", "unclear"]));
  const prompts = formatQuestions([...r.questions, ...r.remainingQuestions]);
  assert.match(prompts, /pages/);
  assert.match(prompts, /visitors/);
  assert.match(prompts, /revisions/);
  const logo = buildReview(fixture(["logo", "deliverables", "Logo design"]));
  assert.match(formatQuestions(logo.questions), /logo versions/);
  assert.doesNotMatch(logo.brief + formatQuestions(logo.questions), /hosting|deploy|site|pages/i);
});

test("relative dates remain open and a calendar date resolves them without changing evidence", () => {
  const v = fixture(website, ["date", "timeline", "Next Friday"]);
  const r = buildReview(v, [confirm("date", "Tomorrow")]);
  assert.ok(r.readiness.blockers.includes("date"));
  assert.equal(r.findings[1].status, "confirmed");
  const corrected = buildReview(v, [confirm("date", "Friday 5 March 2027")]);
  assert.ok(!corrected.readiness.blockers.includes("date"));
  assert.match(corrected.brief, /Friday 5 March 2027 \(user supplied\)/);
});

test("equivalent calendar dates, money and ranges avoid false conflicts", () => {
  const r = buildReview(
    fixture(
      website,
      ["d1", "timeline", "March 5, 2027"],
      ["d2", "timeline", "2027-03-05"],
      ["d3", "timeline", "5 March 2027"],
      ["a", "budget", "₹15,000"],
      ["b", "budget", "INR 15k"],
      ["p", "deliverables", "3–5 pages"],
      ["p2", "deliverables", "4 pages"],
    ),
  );
  assert.deepEqual(r.conflicts, []);
});

test("a vague answer cannot settle a numeric conflict or revive an excluded task", () => {
  const v = fixture(
    website,
    ["a", "deliverables", "3 pages"],
    ["b", "deliverables", "5 pages"],
    ["x", "features", "We do not need online payments yet", "excluded"],
    ["y", "features", "Add payments"],
  );
  const r = buildReview(v, [
    confirm("conflict-page", "Maybe later"),
    confirm("conflict-exclusion-x", "Include now"),
  ]);
  assert.equal(r.conflicts.length, 2);
  assert.deepEqual(r.checklist, ["Website"]);
  assert.equal(r.questions.filter((q) => q.findingId === "page-scope").length, 0);
});

test("explicit negatives, placeholders and malformed answers do not become tasks", () => {
  const v = fixture(website, ["login", "features", "Login", "unclear"]);
  const r = buildReview(v, [
    confirm("login", "No login"),
    confirm("budget", "TBD"),
    confirm("content", null),
    null,
  ]);
  assert.deepEqual(r.checklist, ["Website"]);
  assert.match(r.brief, /Outside current scope[\s\S]*No login/);
  assert.ok(r.readiness.blockers.includes("budget") && r.readiness.blockers.includes("content"));
});

test("payment reversal and deletion use only the current verified input", () => {
  const v = fixture(website, ["pay", "features", "Online payments", "excluded"]);
  assert.deepEqual(buildReview(v).checklist, ["Website"]);
  const current = fixture(website, ["pay", "features", "Online payments"]);
  assert.deepEqual(buildReview(current).checklist, ["Website", "Online payments"]);
  assert.doesNotMatch(buildReview(fixture(website)).brief, /payments/i);
});

test("deployment can be assigned explicitly without adding client work to the checklist", () => {
  assert.match(
    buildReview(bakeryVerified, [confirm("roles", "Builder")]).checklist.join(" "),
    /Hosting and deployment/,
  );
  assert.deepEqual(
    buildReview(bakeryVerified, [confirm("roles", "Client")]).checklist,
    bakeryResult.checklist,
  );
});
