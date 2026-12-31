import test from "node:test";
import assert from "node:assert/strict";
import { localReview, summarize } from "../../app/workspace.ts";
import { POST } from "../../app/api/analyze/route.ts";
import { parseCandidates } from "../../lib/ai/schema.ts";
import cases from "../eval/cases.mjs";
const run = (text, edits = {}) =>
  summarize({ text, mode: "Local", data: localReview(text), edits });
test("estimate question does not leak into earlier statements", () => {
  const r = run(cases[0][0]);
  for (const name of ["iOS", "Android", "payments", "user profiles", "MVP"])
    assert.ok(r.checklist.includes(name));
  const child = r.open.find((f) => f.claim.includes("settlement"));
  assert.equal(child.quote, null);
  assert.equal(child.lineId, null);
  assert.equal(
    r.visible.find((f) => f.id === child.parentId).claim,
    "payments",
  );
  assert.equal(r.readiness, "conditional");
  assert.equal(r.fixedReady, false);
  assert.match(r.questions[0], /marketplace/);
});
test("phase boundaries, double negatives, contrasts and conditions", () => {
  for (const [text, status] of [
    ["Payments, but not in phase one.", "excluded"],
    ["We don't not need payments.", "unclear"],
    ["Payments if possible.", "unclear"],
    ["Maybe payments later.", "excluded"],
    ["Not only payments but also login.", "confirmed"],
  ])
    assert.equal(localReview(text).findings[0].status, status, text);
  assert.deepEqual(run("A website, not an app.").checklist, ["website"]);
});
test("repeat and conflict", () => {
  assert.deepEqual(run("Include search. Include search.").checklist, [
    "search",
  ]);
  assert.equal(run("3 pages.\n5 pages.").checklist.length, 0);
  assert.equal(localReview("Hi! Thanks.").findings.length, 0);
});
test("resolve, dismiss, restore and keep source intact", () => {
  const text = "Build a website. Maybe search.";
  const f = run(text).visible.find((r) => r.claim === "search");
  assert.ok(
    run(text, { [f.id]: "Product filters" }).checklist.includes(
      "Product filters",
    ),
  );
  assert.equal(
    run(text, { [f.id]: null }).visible.some((r) => r.id === f.id),
    false,
  );
  assert.equal(run(text).visible.find((r) => r.id === f.id).quote, "search");
});
test("answered workflow does not generate a second decision", () => {
  assert.ok(
    !run("Build a booking portal with instant booking and calendar.").open.some(
      (f) => /Booking workflow|Availability management/.test(f.claim),
    ),
  );
});
test("model context is validated, linked and never promoted", async (t) => {
  const context = {
    domains: ["Logistics"],
    gaps: [
      {
        title: "Dispatch limits",
        kind: "missing",
        priority: "critical",
        impact: "Determines how many stops can be scheduled.",
        question: "How many stops should each route support?",
      },
    ],
  };
  const findings = [
    {
      quote: "route planner",
      lineId: 1,
      claim: "route planner",
      reason: "Explicit request",
      topic: "deliverables",
      status: "confirmed",
      context,
    },
  ];
  assert.throws(() =>
    parseCandidates(
      JSON.stringify({
        findings: [
          {
            ...findings[0],
            context: {
              ...context,
              gaps: [{ ...context.gaps[0], kind: "confirmed" }],
            },
          },
        ],
      }),
    ),
  );
  process.env.GEMINI_API_KEY = "mock";
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            role: "model",
            parts: [{ text: JSON.stringify({ findings }) }],
          },
        },
      ],
    }),
  );
  const r = await POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Build a route planner." }),
    }),
  );
  const body = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(body.checklist, ["route planner"]);
  assert.equal(body.analysis.open[0].claim, "Dispatch limits");
  assert.equal(body.analysis.open[0].quote, null);
});
