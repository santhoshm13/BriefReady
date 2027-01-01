import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../../lib/analysis/local.ts";
import { integratedReview } from "../../lib/workspace/integrated.ts";
import { reviewRows, replay } from "../../lib/workspace/review.ts";

function review(text, entries) {
  const verified = reconcile(text, entries.map(([quote, topic, status = "confirmed"], i) => ({
    id: "s" + i, claim: quote, quote, topic, lineId: 1, status, reason: "fixture",
  })));
  for (const f of verified.findings) assert.equal(text.slice(f.start, f.end), f.quote);
  const api = integratedReview(verified);
  const result = replay(api);
  assert.deepEqual(result.conflicts, api.conflicts);
  assert.deepEqual(result.checklist, api.checklist);
  return { result, rows: reviewRows(result) };
}

test("one mixed timeline, alternative owners and approximate pricing remain open", () => {
  const date = "Deliver before Tuesday, but there is no fixed deadline";
  const owner = "Hosting is yours, or maybe our team will handle it. We'll decide later.";
  const { result, rows } = review("Build a portal ASAP. " + date + ". " + owner + " Budget around $900.", [
    ["portal", "deliverables"], [date, "timeline", "excluded"], [owner, "roles", "excluded"], ["$900", "budget"],
  ]);
  assert.equal(result.conflicts[0].findingId, "conflict-deadline");
  for (const id of ["conflict-deadline", "s2", "s3"])
    assert.equal(rows.find(f => f.id === id)?.status, "unclear");
  assert.ok(rows.some(f => f.quote === "ASAP" && f.status === "unclear"));
  assert.equal(rows.filter(f => f.status === "excluded").length, 0);
  assert.equal(rows.find(f => f.topic === "acceptance")?.status, "missing");
  assert.equal(result.blockedClaims.length, 0);
  assert.equal(result.readiness.readyToQuote, false);
});

test("separate timeline quotes conflict and can be resolved", () => {
  const { result } = review("Launch by Friday. No fixed deadline.", [
    ["by Friday", "timeline"], ["fixed deadline", "timeline", "excluded"],
  ]);
  assert.equal(result.conflicts.length, 1);
  const updated = replay(result, [{findingId:"conflict-deadline", action:"confirm", answer:"Flexible timeline"}]);
  assert.equal(updated.conflicts.length, 0);
});

for (const [no, yes, citation = yes] of [
  ["No admin dashboard required", "administrators must manage orders from a central panel", "central panel"],
  ["No digital payments", "customers can pay through UPI"],
  ["No online payments", "include PayPal"],
  ["No login required", "add login"],
  ["No gallery", "include a gallery"],
]) {
  test("hold both sides of scope conflict: " + no, () => {
    const { result, rows } = review(no + ", but " + yes + ".", [
      [no, "features", "excluded"], [citation, "features"],
    ]);
    assert.equal(result.conflicts.length, 1);
    assert.equal(rows.find(f => f.id === result.conflicts[0].findingId)?.status, "unclear");
    assert.equal(rows.some(f => f.id === "s0" || f.id === "s1"), false);
    assert.deepEqual(result.checklist, []);
    assert.equal(result.blockedClaims.length, 0);
  });
}

for (const [no, yes] of [
  ["No online payments", "cash on delivery"],
  ["No admin panel", "a customer dashboard"],
  ["No card payments", "support UPI"],
]) {
  test("keep distinct alternatives separate: " + no, () => {
    const { result, rows } = review(no + ", but " + yes + ".", [[no, "features", "excluded"], [yes, "features"]]);
    assert.equal(result.conflicts.length, 0);
    assert.equal(rows.find(f => f.id === "s0")?.status, "excluded");
  });
}

test("content assistance does not settle ownership", () => {
  const text = "We need help with the remaining content";
  const { rows } = review(text, [[text, "content"]]);
  assert.equal(rows.find(f => f.id === "s0")?.status, "confirmed");
  assert.equal(rows.find(f => f.id === "content-division")?.status, "missing");
});

test("a tight delivery window raises a schedule question for complex work", () => {
  const { rows } = review("Build an app with live tracking and notifications within three days.", [
    ["app", "deliverables"], ["live tracking", "features"], ["notifications", "features"],
    ["within three days", "timeline", "unclear"],
  ]);
  assert.ok(rows.some(f => f.id === "schedule"));
});

test("a standalone flexible schedule is unclear without an invented conflict", () => {
  const { rows, result } = review("No hard deadline.", [["No hard deadline", "timeline", "excluded"]]);
  assert.equal(result.conflicts.length, 0);
  assert.equal(rows.find(f => f.id === "s0")?.status, "unclear");
});
