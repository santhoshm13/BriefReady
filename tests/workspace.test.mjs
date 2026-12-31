import test from "node:test";
import assert from "node:assert/strict";
import { bakeryCandidates, bakeryRequest } from "./fixtures/bakery.ts";
import { buildReview, formatQuestions } from "../lib/workspace/review.ts";
import { verifyFindings } from "../lib/workspace/verify.ts";

test("preserves offsets, blocks invented numbers, keeps exclusions out of export", () => {
  const text = bakeryRequest.text.replace("\n", "\r\n");
  const verified = verifyFindings(text, bakeryCandidates);
  assert.equal(verified.blockedClaims.length, 1);
  for (const f of verified.findings) assert.equal(text.slice(f.start, f.end), f.quote);
  const result = buildReview(verified, []);
  assert.equal(result.coverage, 2);
  assert.deepEqual(result.checklist, ["Bakery website", "Online ordering"]);
  assert.doesNotMatch(result.brief, /payment|5 pages/i);
});

test("manual decisions update all derived outputs without changing source findings", () => {
  const verified = verifyFindings(bakeryRequest.text, bakeryCandidates);
  const updated = buildReview(verified, [
    { action: "confirm", findingId: "method", answer: "Pickup only" },
    { action: "dismiss", findingId: "missing-budget" },
  ]);
  assert.match(updated.brief, /Pickup only \(user confirmed\)/);
  assert.ok(updated.checklist.some((s) => s.includes("Pickup only")));
  assert.ok(!updated.questions.some((q) => ["method", "missing-budget"].includes(q.findingId)));
  assert.match(formatQuestions(updated.questions, true), /^Subject:/);
  assert.doesNotMatch(formatQuestions(updated.questions, false), /^Subject:/);
  assert.equal(verified.findings.find((f) => f.id === "method").status, "unclear");
});

test("conflicting counts remain open and never become two checklist promises", () => {
  const findings = ["3 pages", "5 pages"].map((quote, i) => ({
    ...bakeryCandidates[0],
    quote,
    claim: quote,
    id: String(i),
    lineId: i + 1,
  }));
  const verified = verifyFindings("3 pages\n5 pages", findings);
  const result = buildReview(verified, []);
  assert.equal(result.checklist.length, 0);
  assert.match(result.warnings.join(" "), /Conflicting/);
  assert.deepEqual(result.questions[0].options, ["3", "5", "Other / exact answer"]);
});

test("protects against unsupported quotes and stripped negations", () => {
  const candidate = { ...bakeryCandidates[1], quote: "online payments", claim: "Online payments" };
  for (const input of ["Do not include online payments", "Do not include checkout"]) {
    assert.equal(verifyFindings(input, [candidate]).blockedClaims.length, 1);
  }
});
