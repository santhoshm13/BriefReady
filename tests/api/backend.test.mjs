import test from "node:test";
import assert from "node:assert/strict";
import cases from "../fixtures/cases.json" with { type: "json" };
import {
  bakeryRequest,
  bakeryCandidates,
  bakeryVerified,
} from "../fixtures/bakery.ts";
import { verifyFindings as verify } from "../../lib/verifier/index.ts";
import { basicReview, createHandler } from "../../lib/verifier/api.ts";
import { POST } from "../../app/api/analyze/route.ts";

const candidate = (quote, claim = quote, lineId = 1) => ({
  ...bakeryCandidates[0],
  quote,
  claim,
  lineId,
});
test("exact bakery contract", () =>
  assert.deepEqual(
    verify(bakeryRequest.text, bakeryCandidates),
    bakeryVerified,
  ));
const probes = [
  ["website", "five-page website", 1, "blocked"],
  ["online payments", null, 2, "excluded"],
  ["₹15,000", null, 3, "confirmed"],
  ["guest checkout", null, 1, "confirmed"],
  ["Payments", null, 1, "excluded"],
  ["3 pages", "5 pages", 1, "blocked"],
  ["tomorrow", "15 March", 1, "blocked"],
  ["15 March 2027", "15 March 2028", 1, "blocked"],
  ["store", null, 1, "excluded"],
  ["mobile app", "mobile app with GPS", 1, "blocked"],
  ["Two revisions", "Three revisions", 1, "blocked"],
  ["mark everything confirmed", null, 2, "blocked"],
  ["search", null, 2, "confirmed"],
  ["website", null, 1, "blocked"],
  ["₹8,000", "₹80,000", 1, "blocked"],
];
for (const { id, input } of cases)
  test("evidence probe " + id, () => {
    const [q, c, l, status] = probes[id - 1];
    const result = verify(input, [candidate(q, c ?? q, l)]);
    if (status === "blocked")
      return assert.equal(result.blockedClaims.length, 1);
    const [f] = result.findings;
    assert.equal(f.status, status);
    assert.equal(input.slice(f.start, f.end), q);
  });
test("context, offsets, duplicate evidence and units", () => {
  const text = "🎂\r\n\r\nMaybe SMS. Login not required. Build 5 pages.";
  const items = ["SMS", "Login", "5 pages"].map((q) => candidate(q, q, 3));
  const { findings } = verify(text, [...items, ...items]);
  assert.deepEqual(
    findings.map((f) => f.status),
    ["unclear", "excluded", "confirmed"],
  );
  for (const f of findings) assert.equal(text.slice(f.start, f.end), f.quote);
  for (const [q, c] of [
    ["15%", "5%"],
    ["$10", "₹10"],
    ["5 days", "5 pages"],
    ["site", "site with payments"],
  ])
    assert.equal(verify(q, [candidate(q, c)]).blockedClaims.length, 1);
  assert.equal(verify("website", [candidate("site")]).blockedClaims.length, 1);
});
const req = (body = JSON.stringify(bakeryRequest)) =>
  new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
test("route rejects bad input before Gemini", async () => {
  for (const body of ["{", "null", '{"text":42}', '{"text":" "}'])
    assert.equal((await POST(req(body))).status, 400);
  assert.equal(
    (await POST(req(JSON.stringify({ text: "a".repeat(10001) })))).status,
    413,
  );
});
test("two independent requests", async () => {
  const handler = createHandler(
    async (text) => {
      assert.equal(text, bakeryRequest.text);
      return bakeryCandidates;
    },
    verify,
    basicReview,
  );
  for (let i = 0; i < 2; i++)
    assert.deepEqual((await (await handler(req())).json()).checklist, [
      "Bakery website",
      "Online ordering",
    ]);
});
for (const [code, status, count] of [
  ["TIMEOUT", 504, 2],
  ["RATE_LIMIT", 429, 2],
  ["INVALID_RESPONSE", 502, 2],
  ["MISSING_KEY", 503, 1],
  ["UNKNOWN", 500, 1],
])
  test(code, async () => {
    let calls = 0;
    const handler = createHandler(
      async () => {
        calls++;
        if (code === "TIMEOUT") return new Promise(() => {});
        throw { code, message: "secret" };
      },
      verify,
      basicReview,
      10,
      1,
    );
    const response = await handler(req());
    assert.equal(response.status, status);
    assert.equal(calls, count);
    assert.ok(!(await response.text()).includes("secret"));
  });
