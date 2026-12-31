import assert from "node:assert/strict";
import test, { after } from "node:test";
import cases from "../fixtures/cases.json" with { type: "json" };
import { buildReview } from "../../lib/rules/index.ts";
import { annotate, presetAnnotations } from "./presets.mjs";

// Independent checklist expectations, in fixture order. Missing tasks count even on empty output.
const required = [
  ["website"],
  ["website", "menu page", "online ordering"],
  ["menu site"],
  ["store", "guest checkout"],
  ["booking app"],
  ["site"],
  ["site", "login", "subscriptions", "payments"],
  ["one-page portfolio"],
  ["gallery", "contact form"],
  ["mobile app"],
  ["logo", "SVG", "PNG"],
  ["landing page"],
  ["catalogue", "search"],
  [],
  ["one page", "contact form", "You deploy to my hosting"],
];
const metrics = {
  cases: 0,
  references: 0,
  valid: 0,
  required: 0,
  missed: 0,
  tasks: 0,
  unsupported: 0,
  excluded: 0,
  leaked: 0,
};
after(() => {
  assert.equal(metrics.cases, cases.length);
  console.log("Annotated rules benchmark", JSON.stringify(metrics));
});

// Hand-annotated verifier outputs. Each quotation must occur verbatim in the supplied input.
function scenario(id, annotations, check) {
  const { input, expect } = cases.find((c) => c.id === id);
  test("Case " + id + " — " + expect, () => {
    const findings = annotate(input, annotations);
    const review = buildReview({ findings, blockedClaims: [] });
    assert.deepEqual(buildReview({ findings, blockedClaims: [] }), review);
    const expected = required[id - 1];
    const excluded = findings.filter((f) => f.status === "excluded");
    metrics.cases++;
    metrics.references += findings.length;
    metrics.valid += findings.filter(
      (f) =>
        input.slice(f.start, f.end) === f.quote && input.slice(0, f.start).split("\n").length === f.lineId,
    ).length;
    metrics.required += expected.length;
    metrics.missed += expected.filter((item) => !review.checklist.includes(item)).length;
    metrics.tasks += review.checklist.length;
    metrics.unsupported += review.checklist.filter((item) => !expected.includes(item)).length;
    metrics.excluded += excluded.length;
    metrics.leaked += excluded.filter((f) => review.checklist.includes(f.claim)).length;
    assert.deepEqual(review.checklist, expected);
    assert.equal(review.dimensions.length, 7);
    assert.equal(review.coverage, new Set(findings.map((f) => f.topic)).size);
    assert.deepEqual(review.findings.slice(0, findings.length), findings);
    assert.ok(review.questions.length <= 7);
    for (const q of [...review.questions, ...review.remainingQuestions]) {
      assert.equal(q.options.length, 4);
      assert.equal(q.options[3], "Other");
      assert.ok(
        review.findings.some((f) => f.id === q.findingId && ["unclear", "missing"].includes(f.status)),
      );
    }
    check(review, review.questions.map((q) => q.question).join(" "));
  });
}

scenario(1, presetAnnotations[1], (r, q) => {
  assert.deepEqual(r.checklist, ["website"]);
  assert.match(q, /visual direction/);
  assert.match(q, /date/);
  assert.doesNotMatch(r.brief, /\d/);
});

scenario(2, presetAnnotations[2], (r, q) => {
  assert.deepEqual(r.checklist, ["website", "menu page", "online ordering"]);
  assert.equal(r.findings[5].lineId, 2);
  assert.match(q, /receive orders/);
});

scenario(
  3,
  [
    ["deliverables", "menu site"],
    ["budget", "₹15,000"],
    ["content", "I will supply photos"],
  ],
  (r, q) => {
    assert.equal(r.findings[1].lineId, 3);
    assert.match(r.brief, /₹15,000/);
    assert.match(r.brief, /I will supply photos/);
    assert.match(q, /copy/);
    assert.equal(r.dimensions[2].status, "partial");
    assert.deepEqual(r.checklist, ["menu site"]);
  },
);

scenario(
  4,
  [
    ["deliverables", "store"],
    ["features", "login", "excluded"],
    ["features", "guest checkout"],
  ],
  (r) => assert.deepEqual(r.checklist, ["store", "guest checkout"]),
);

scenario(
  5,
  [
    ["deliverables", "booking app"],
    ["features", "SMS", "unclear"],
    ["features", "Payments", "excluded"],
  ],
  (r, q) => {
    assert.deepEqual(r.checklist, ["booking app"]);
    assert.match(q, /SMS/);
    assert.doesNotMatch(q, /Payments/);
  },
);

scenario(6, presetAnnotations[6], (r) => {
  assert.deepEqual(r.checklist, ["site"]);
  assert.deepEqual(r.conflicts[0].relatedIds, ["f1", "f2"]);
  assert.match(r.questions[0].question, /3 pages.*5 pages/);
  assert.doesNotMatch(r.brief, /[35] pages/);
});

scenario(
  7,
  [
    ["deliverables", "site"],
    ["features", "login"],
    ["features", "subscriptions"],
    ["features", "payments"],
    ["timeline", "tomorrow", "unclear"],
  ],
  (r) => {
    assert.match(r.warnings.join(" "), /Schedule risk/);
    assert.deepEqual(r.conflicts, []);
    assert.match(r.brief, /Timeline — To be confirmed/);
    assert.doesNotMatch(r.brief, /\d{4}/);
  },
);

scenario(
  8,
  [
    ["deliverables", "one-page portfolio"],
    ["timeline", "15 March 2027"],
    ["features", "animations", "excluded"],
  ],
  (r, q) => {
    assert.deepEqual(r.checklist, ["one-page portfolio"]);
    assert.match(r.brief, /15 March 2027/);
    assert.doesNotMatch(q, /date|launch/);
  },
);

scenario(
  9,
  [
    ["deliverables", "gallery"],
    ["deliverables", "store", "excluded"],
    ["features", "contact form"],
  ],
  (r) => assert.deepEqual(r.checklist, ["gallery", "contact form"]),
);

scenario(
  10,
  [
    ["deliverables", "mobile app"],
    ["features", "like Uber", "unclear"],
  ],
  (r, q) => {
    assert.deepEqual(r.checklist, ["mobile app"]);
    assert.match(q, /reference/);
    assert.doesNotMatch(r.brief, /GPS|payment|ride/i);
  },
);

scenario(
  11,
  [
    ["deliverables", "logo"],
    ["features", "SVG"],
    ["features", "PNG"],
    ["acceptance", "Two revisions"],
  ],
  (r, q) => {
    assert.deepEqual(r.checklist, ["logo", "SVG", "PNG"]);
    assert.match(r.brief, /Two revisions/);
    assert.doesNotMatch(q, /website|site|host|deploy|pages/i);
  },
);

scenario(12, [["deliverables", "landing page"]], (r) => {
  assert.deepEqual(r.checklist, ["landing page"]);
  assert.equal(r.readiness.readyToQuote, false);
});

scenario(
  13,
  [
    ["deliverables", "catalogue"],
    ["features", "search"],
    ["features", "search", "confirmed", "search", true],
  ],
  (r) => {
    assert.deepEqual(r.checklist, ["catalogue", "search"]);
    assert.equal(new Set(r.questions.map((q) => q.question)).size, r.questions.length);
  },
);

scenario(14, [], (r) => {
  assert.equal(r.coverage, 0);
  assert.equal(r.readiness.readyToQuote, false);
  assert.match(r.warnings[0], /describe/);
  assert.deepEqual([r.findings, r.questions, r.checklist], [[], [], []]);
});

scenario(15, presetAnnotations[15], (r) => {
  assert.equal(r.coverage, 7);
  assert.equal(r.readiness.resolved, 7);
  assert.ok(r.readiness.readyToQuote);
  assert.deepEqual(r.questions, []);
  assert.deepEqual(r.warnings, []);
  for (const f of r.findings) assert.ok(r.brief.includes(f.claim));
  assert.deepEqual(r.checklist, ["one page", "contact form", "You deploy to my hosting"]);
});
