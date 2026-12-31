import test from "node:test";
import assert from "node:assert/strict";
import { localReview, summarize } from "../../app/workspace.ts";
import { segment } from "../../lib/analysis/segments.ts";
import { quantities, measurements } from "../../lib/analysis/facts.ts";
import { verifyFindings } from "../../lib/verifier/index.ts";
import { readFileSync } from "node:fs";

const cases = ["original_local", "extended_local", "holdout_results"].flatMap(
  (n) =>
    JSON.parse(
      readFileSync(
        new URL(
          "../../evaluation_independent/independent_" + n + ".json",
          import.meta.url,
        ),
        "utf8",
      ),
    ).resultsByEngine.local,
);
const review = (text) =>
  summarize({ data: localReview(text), text, mode: "Local", edits: {} });
const prior = (id) => review(cases.find((c) => c.id === id).clientInput);
const conflicts = (r) =>
  r.visible.filter((f) => f.reason.startsWith("Conflicting"));
const excluded = (text) =>
  review(text)
    .visible.filter((f) => f.status === "excluded")
    .map((f) => f.quote);
test("recurring service is not a scope commitment", () => {
  const a = prior("TC-007");
  assert.deepEqual(a.checklist, ["Instagram", "LinkedIn"]);
  assert.equal(a.readiness, "conditional");
  assert.equal(a.outcomes.recurring, false);
  assert.ok(a.notes.some((n) => n.role === "business objective"));
  assert.ok(a.notes.some((n) => n.role === "subjective preference"));
  assert.match(a.questions[0], /posts/i);
  assert.ok(a.open.some((f) => f.topic === "content"));
});
test("rates, rough estimates and signed scope have different evidence requirements", () => {
  const a = prior("DEV08");
  assert.equal(a.outcomes.hourlyRate, true);
  assert.equal(a.implementationReady, false);
  assert.notEqual(a.readiness, "ready");
  assert.equal(review("A fixed quote for a portal.").readiness, "not ready");
  const b = review("Build a mobile app for stock taking. Ballpark?");
  assert.ok(b.assumptions.length);
  assert.equal(b.readiness, "conditional");
  assert.equal(b.fixedReady, false);
});
test("print job distinguishes inputs, output, revision allowance and acceptance", () => {
  const r = prior("HOLD-011");
  assert.equal(r.fixedReady, true);
  assert.ok(["PDF", "PNG"].every((s) => r.checklist.includes(s)));
  assert.ok(
    r.coverageFacts.sizes &&
      r.coverageFacts.quality &&
      r.coverageFacts.bleed &&
      r.coverageFacts.revisions,
  );
  assert.ok(!r.checklist.some((c) => /supply|^delivery$/i.test(c)));
  assert.equal(r.open.length, 0);
  assert.ok(
    r.visible.some(
      (f) => f.topic === "content" && /logo.*two photos/.test(f.quote),
    ),
  );
});
test("objectives and commercial questions cannot authorize work", () => {
  for (const s of [
    "We want more leads.",
    "We have no existing backend.",
    "What is your hourly rate?",
    "We already have a website.",
  ])
    assert.deepEqual(review(s).checklist, []);
});
test("video quantity cannot conflict with its parent", () => {
  assert.deepEqual(prior("DEV05").checklist, ["three videos every week"]);
  const r = prior("TC-006");
  assert.deepEqual(conflicts(r), []);
  assert.ok(!r.checklist.some((t) => /filmed/.test(t)));
  assert.ok(r.notes.some((n) => n.role === "existing asset"));
  assert.match(r.questions[0], /footage/i);
});
for (const [id, objects] of [
  ["HOLD-004", ["social engineering", "phishing"]],
  ["HOLD-007", ["Remediation"]],
  ["HOLD-010", ["existing WordPress blog"]],
  ["HOLD-014", ["WhatsApp"]],
]) {
  test(id + " exclusions", () =>
    assert.deepEqual(
      excluded(cases.find((c) => c.id === id).clientInput),
      objects,
    ),
  );
}
for (const [input, expected] of [
  ["No linen, thread or wax.", ["linen", "thread", "wax"]],
  ["Neither glazing nor polishing.", ["glazing", "polishing"]],
  ["Do not modify the legacy microsite.", ["legacy microsite"]],
  ["We no longer need bindery services.", ["bindery services"]],
  ["Leave the footnotes unchanged.", ["footnotes"]],
  ["Everything except engraving.", ["engraving"]],
  ["Grading is not required.", ["Grading"]],
  ["Do not include payments or subscriptions.", ["payments", "subscriptions"]],
  ["Without paper proofs.", ["paper proofs"]],
  [
    "No problem. No later than Friday. Not only search but also filters. Without sacrificing performance. No more than five screens. We have no existing backend.",
    [],
  ],
])
  test(input, () => assert.deepEqual(excluded(input), expected));
test("equivalent facts retain secondary spans", () => {
  const a = review("Three videos every week.\r\n\r\n3 videos per week.");
  assert.equal(a.checklist.length, 1);
  const f = a.visible.find((r) => r.evidence);
  assert.deepEqual(
    f.evidence.map((e) => e.lineId),
    [1, 3],
  );
});
test("conflicts block quoting but respect unit, object, bounds, phase and frequency", () => {
  for (const s of [
    "3 pages for the public website. 6 pages for the admin portal.",
    "At least three screens. No more than five screens.",
    "Three screens in phase one. Six screens in phase two.",
    "Three videos per week. Six images per week.",
    "Three videos per month. Four videos per week.",
    "60 minutes of raw footage. Final video is 5 minutes.",
  ])
    assert.deepEqual(conflicts(review(s)), [], s);
  const a = review("Three videos per week. Six videos per week.");
  assert.equal(conflicts(a).length, 2);
  assert.equal(a.fixedReady, false);
  assert.deepEqual(a.checklist, []);
  assert.deepEqual(
    review("We originally wanted six pages, but now only three.").checklist,
    ["three pages"],
  );
});
test("quantitative constraints keep comparators, formats and units", () => {
  const q = quantities(
    "₹20,000 per month, five to seven screens, up to ten revisions, 99.9% and 300 DPI.",
  );
  assert.deepEqual(
    q.map((x) => [x.lower, x.upper, x.frequency]),
    [
      [20000, 20000, "month"],
      [5, 7, null],
      [null, 10, null],
      [99.9, 99.9, null],
      [300, 300, null],
    ],
  );
  assert.deepEqual(measurements("A4 1920 × 1080 PDF with bleed"), [
    "A4",
    "1920 × 1080",
    "PDF",
    "bleed",
  ]);
});
test("protected boundaries preserve UTF-16 positions", () => {
  const text =
    "• 📦 Next.js, Node.js, Vue.js, ASP.NET, .NET v2.5 (EU (FR, ES)) and 99.9%; email dev@example.com. Visit https://example.com/test. “Hello; world!”";
  const p = segment(text);
  for (const x of p)
    assert.equal(text.slice(x.at, x.at + x.quote.length), x.quote);
  assert.equal(p.length, 4);
  assert.match(
    prior("HOLD-001").checklist.join(" "),
    /French \(Latin American Spanish, European French\)/,
  );
  assert.ok(prior("HOLD-010").checklist.some((t) => t.includes("Next.js")));
});
test("coordinated items inherit their own action", () => {
  assert.deepEqual(
    review("Build login, search, filters and a wishlist.").checklist.sort(),
    ["filters", "login", "search", "wishlist"],
  );
  assert.deepEqual(
    review("Client supplies copy, photos and logos.").checklist,
    [],
  );
  assert.deepEqual(
    review("Features:\n- Carbon ledger\n- Route scoring").checklist,
    ["Carbon ledger", "Route scoring"],
  );
});
for (const [input, service] of [
  ["Write documentation for our existing payment API.", "documentation"],
  ["Photograph products for our Shopify store.", "photography"],
  ["Audit our website for accessibility.", "assessment"],
  ["Our SaaS dashboard feels outdated. Redesign it.", "redesign"],
]) {
  test(input, () => {
    const r = review(input);
    assert.ok(r.engagements.includes(service));
    assert.ok(!r.domains.some((d) => /SaaS|Website|API|commerce/i.test(d)));
    assert.ok(
      r.checklist.length &&
        !r.checklist.some((t) =>
          /^(SaaS|dashboard|API|website|store)$/i.test(t),
        ),
    );
    assert.ok(!r.questions.some((q) => /tenant|checkout|database/i.test(q)));
  });
}
test("unfamiliar service is preserved with reduced coverage", () => {
  const r = review("Restore our old tapestries.");
  assert.ok(r.limitedCoverage);
  assert.notEqual(r.readiness, "ready");
  assert.match(r.questions[0], /tapestries/);
  assert.ok(prior("HOLD-005").engagements.includes("migration"));
  assert.ok(prior("HOLD-005").checklist.length);
});
test("wrong actor and unsupported feature cannot be verified by a matching quote", () => {
  for (const [quote, claim] of [
    ["I supply photos", "You supply photos"],
    ["website", "website with cart"],
  ]) {
    const r = verifyFindings(quote, [
      {
        quote,
        claim,
        lineId: 1,
        topic: "deliverables",
        status: "confirmed",
        id: "test",
        reason: "test",
      },
    ]);
    assert.ok(!r.findings.some((f) => f.status === "confirmed"));
  }
});
test("all existing regression inputs retain exact primary and alternate evidence", () => {
  for (const { clientInput: text } of cases)
    for (const f of review(text).visible.filter((x) => x.quote)) {
      for (const e of [f, ...(f.evidence ?? [])]) {
        assert.equal(text.slice(e.start, e.end), e.quote);
        assert.equal(text.slice(0, e.start).split(/\r\n?|\n/).length, e.lineId);
      }
    }
});

test("mixed services keep distinct scope and dependencies", () => {
  const r = review(
    "Write documentation for our API and photograph our devices.",
  );
  assert.ok(
    r.engagements.includes("documentation") &&
      r.engagements.includes("photography"),
  );
  assert.equal(r.checklist.length, 2);
  assert.ok(!r.domains.includes("API / backend"));
});
test("different time periods stay separate", () => {
  assert.equal(
    conflicts(review("Three videos in June. Six videos in July.")).length,
    0,
  );
  assert.equal(
    review("We need three videos weekly. 3 videos per week.").checklist.length,
    1,
  );
});
test("negative changes and future history", () => {
  assert.deepEqual(
    excluded("Grading was previously requested but is no longer required."),
    ["Grading"],
  );
  assert.equal(
    review("Proofs are for a later phase.").visible.find(
      (f) => f.quote === "Proofs",
    ).phase,
    "future",
  );
});
test("ordered list and inherited exclusions", () => {
  const r = review("Exclude:\r\n1. Search\r\n2. Book binding");
  assert.deepEqual(r.checklist, []);
  assert.deepEqual(
    r.visible.filter((f) => f.status === "excluded").map((f) => f.lineId),
    [2, 3],
  );
});
test("existing responsibilities are separately traceable", () => {
  const r = review("Client supplies copy, photos and logos.");
  assert.deepEqual(
    r.visible.find((f) => f.topic === "content").statement.suppliedMaterials,
    ["copy", "photos", "logos"],
  );
});
