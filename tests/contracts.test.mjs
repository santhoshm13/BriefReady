import assert from "node:assert/strict";
import test from "node:test";
import { bakeryRequest, bakeryResult as result, bakeryVerified } from "./fixtures/bakery.ts";

test("verified quotes match the original line and offsets", () => {
  for (const item of bakeryVerified.findings) {
    assert.equal(bakeryRequest.text.slice(item.start, item.end), item.quote);
    assert.ok(bakeryRequest.text.split("\n")[item.lineId - 1].includes(item.quote));
  }
});

test("review covers seven topics and includes only confirmed tasks", () => {
  assert.equal(new Set(result.findings.map(f => f.topic)).size, 7);
  assert.equal(new Set(bakeryVerified.findings.map(f => f.topic)).size, result.coverage);
  assert.deepEqual(result.checklist, result.findings.filter(f => f.status === "confirmed").map(f => f.claim));
  for (const q of result.questions) {
    assert.ok(result.findings.some(f => f.id === q.findingId && ["missing", "unclear"].includes(f.status)));
  }
});
