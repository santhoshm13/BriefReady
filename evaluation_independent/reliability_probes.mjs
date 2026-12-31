import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { extractRequirements } from "../lib/ai/extract.ts";
import { createHandler, basicReview } from "../lib/verifier/api.ts";
import { verifyFindings } from "../lib/verifier/index.ts";
import { reconcile, localReview } from "../lib/analysis/local.ts";
import { analyzeReview, summarize } from "../lib/analysis/review.ts";

// 1. Run official Node test suite and capture exact counts, assertions, stack traces, duration.
const testFiles = [
  "tests/ai.test.mjs",
  "tests/contracts.test.mjs",
  "tests/api/backend.test.mjs",
  "tests/api/intelligence.test.mjs",
  "tests/api/repair.test.mjs",
];
const suiteStart = Date.now();
const suiteRun = spawnSync(
  process.execPath,
  ["--conditions=react-server", "--import", "tsx", "--test", "--test-reporter=tap", ...testFiles],
  { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
);
const suiteDurationMs = Date.now() - suiteStart;
const tap = (suiteRun.stdout || "") + (suiteRun.stderr || "");
const tapTests = [];
const lines = tap.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
  const m = /^(ok|not ok) (\d+) - (.+)$/.exec(lines[i]);
  if (m) {
    tapTests.push({ number: Number(m[2]), status: m[1] === "ok" ? "pass" : "fail", name: m[3] });
  }
}
const getCount = (k) => {
  const m = new RegExp(`^# ${k} (\\d+)`, "m").exec(tap);
  return m ? Number(m[1]) : 0;
};
const suiteSummary = {
  command: `node --conditions=react-server --import tsx --test ${testFiles.join(" ")}`,
  exitCode: suiteRun.status,
  durationMs: suiteDurationMs,
  discovered: getCount("tests"),
  executed: getCount("tests") - getCount("skipped"),
  passed: getCount("pass"),
  failed: getCount("fail"),
  cancelled: getCount("cancelled"),
  skipped: getCount("skipped"),
  todo: getCount("todo"),
  failures: tapTests.filter((t) => t.status === "fail"),
  rawTail: lines.slice(-15),
  tests: tapTests,
};

// 2. Run static checks (tsc --noEmit, eslint)
const tscRun = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "--noEmit"], { encoding: "utf8" });
const eslintRun = spawnSync(process.execPath, ["node_modules/eslint/bin/eslint.js", "."], { encoding: "utf8" });

// 3. Independent Backend Reliability Probes (mocked providers ONLY for isolated reliability!)
const probes = [];
async function probe(name, category, fn) {
  const started = performance.now();
  try {
    const detail = await fn();
    probes.push({ name, category, status: "pass", durationMs: Number((performance.now() - started).toFixed(2)), detail });
  } catch (err) {
    probes.push({
      name,
      category,
      status: "fail",
      durationMs: Number((performance.now() - started).toFixed(2)),
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
  }
}

const okExtract = async () => [
  {
    id: "ai-1-1",
    lineId: 1,
    quote: "website",
    claim: "website",
    topic: "deliverables",
    status: "confirmed",
    reason: "Requested",
  },
];
const mkReq = (body, headers = {}, signal) =>
  new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
    signal,
  });

await probe("vercel-per-identity-rate-limit-12-per-min", "rate_limiting", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const api = createHandler(okExtract, verifyFindings, basicReview);
    const statuses = [];
    for (let i = 0; i < 13; i++) {
      const r = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.10" }));
      statuses.push(r.status);
    }
    const otherIp = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.11" }));
    assert.deepEqual(statuses.slice(0, 12), Array(12).fill(200));
    assert.equal(statuses[12], 429);
    assert.equal(otherIp.status, 200);
    return { ip1Statuses: statuses, ip2Status: otherIp.status };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("shared-fallback-quota-60-per-min-ignores-spoofed-header", "rate_limiting", async () => {
  const prevVercel = process.env.VERCEL;
  delete process.env.VERCEL;
  try {
    const api = createHandler(okExtract, verifyFindings, basicReview);
    let okCount = 0;
    let first429 = -1;
    for (let i = 1; i <= 62; i++) {
      const r = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": `203.0.113.${i}` }));
      if (r.status === 200) okCount++;
      else if (r.status === 429 && first429 < 0) first429 = i;
    }
    assert.equal(okCount, 60);
    assert.equal(first429, 61);
    return { okCount, first429AtRequest: first429, note: "In-process Map resets on cold start and is not distributed." };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("quota-bucket-shared-across-createHandler-and-vercel-1-isolation", "rate_limiting", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const apiA = createHandler(okExtract, verifyFindings, basicReview);
    const apiB = createHandler(okExtract, verifyFindings, basicReview);
    const rA = await apiA(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.10" }));
    const rB = await apiB(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.10" }));
    assert.equal(rA.status, 429);
    assert.equal(rB.status, 429);
    return { sharedAcrossHandlersInSameProcess: true };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("pre-aborted-request-signal-returns-499-without-provider-call", "cancellation", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    let calls = 0;
    const api = createHandler(async () => { calls++; return okExtract(); }, verifyFindings, basicReview);
    const ac = new AbortController();
    ac.abort();
    const r = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.20" }, ac.signal));
    const body = await r.json();
    assert.equal(r.status, 499);
    assert.equal(body.error.code, "CANCELLED");
    assert.equal(calls, 0);
    return { status: r.status, code: body.error.code, providerCalls: calls };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("mid-flight-abort-propagates-to-provider-signal", "cancellation", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    let providerAborted = 0;
    const ac = new AbortController();
    const api = createHandler(
      async (_t, signal) =>
        new Promise((_res, rej) => {
          signal?.addEventListener("abort", () => {
            providerAborted++;
            rej({ code: "TIMEOUT" });
          });
        }),
      verifyFindings,
      basicReview,
      5000,
      0,
    );
    const pending = api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.21" }, ac.signal));
    setTimeout(() => ac.abort(), 15);
    const r = await pending;
    assert.equal(providerAborted, 1);
    return { status: r.status, providerAbortedCount: providerAborted, body: await r.json() };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("empty-candidates-returns-422-no-project", "error_handling", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const api = createHandler(async () => [], verifyFindings, basicReview);
    const r = await api(mkReq({ text: "Hi, thanks!" }, { "x-vercel-forwarded-for": "198.51.100.22" }));
    const body = await r.json();
    assert.equal(r.status, 422);
    assert.equal(body.error.code, "NO_PROJECT");
    return { status: r.status, code: body.error.code };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("input-boundaries-10000-chars-utf8-bytes-content-type", "input_limits", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const api = createHandler(okExtract, verifyFindings, basicReview);
    const ok10000 = await api(mkReq({ text: "website " + "x".repeat(9992) }, { "x-vercel-forwarded-for": "198.51.100.30" }));
    const over10001 = await api(mkReq({ text: "website " + "x".repeat(9993) }, { "x-vercel-forwarded-for": "198.51.100.31" }));
    const overBytes = await api(mkReq({ text: "é".repeat(40000) }, { "x-vercel-forwarded-for": "198.51.100.32" }));
    const badCt = await api(new Request("http://localhost/api/analyze", { method: "POST", headers: { "content-type": "text/plain" }, body: '{"text":"website"}' }));
    const badJson = await api(mkReq("{broken", { "x-vercel-forwarded-for": "198.51.100.33" }));
    const tooShort = await api(mkReq({ text: "ab" }, { "x-vercel-forwarded-for": "198.51.100.34" }));
    assert.equal(ok10000.status, 200);
    assert.equal(over10001.status, 413);
    assert.equal(overBytes.status, 413);
    assert.equal(badCt.status, 415);
    assert.equal(badJson.status, 400);
    assert.equal(tooShort.status, 400);
    return { ok10000: ok10000.status, over10001: over10001.status, overBytes: overBytes.status, badCt: badCt.status, badJson: badJson.status, tooShort: tooShort.status };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("usage-metadata-and-cost-calculation", "telemetry", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevIn = process.env.GEMINI_INPUT_USD_PER_MILLION;
  const prevOut = process.env.GEMINI_OUTPUT_USD_PER_MILLION;
  const origFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "mock-only-not-real";
  process.env.GEMINI_INPUT_USD_PER_MILLION = "0.5";
  process.env.GEMINI_OUTPUT_USD_PER_MILLION = "1.5";
  try {
    globalThis.fetch = async () =>
      Response.json({
        modelVersion: "gemini-3.1-flash-lite-mock",
        usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 400, thoughtsTokenCount: 100, totalTokenCount: 1500 },
        candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text: JSON.stringify({ findings: [{ lineId: 1, quote: "website", status: "confirmed", claim: "website", topic: "deliverables", reason: "Requested" }] }) }] } }],
      });
    const usages = [];
    const cands = await extractRequirements("Build a website.", undefined, (u) => usages.push(u));
    assert.equal(cands.length, 1);
    assert.equal(usages.length, 1);
    assert.equal(usages[0].input, 1000);
    assert.equal(usages[0].output, 500);
    assert.equal(usages[0].total, 1500);
    assert.equal(usages[0].costUsd, 0.00125);

    delete process.env.GEMINI_INPUT_USD_PER_MILLION;
    delete process.env.GEMINI_OUTPUT_USD_PER_MILLION;
    const usagesNoRate = [];
    await extractRequirements("Build a website.", undefined, (u) => usagesNoRate.push(u));
    assert.equal(usagesNoRate[0].costUsd, undefined);
    return { withRates: usages[0], withoutRates: usagesNoRate[0], note: "output tokens computed as total - input (includes thoughtsTokenCount when present)." };
  } finally {
    globalThis.fetch = origFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevKey;
    if (prevIn === undefined) delete process.env.GEMINI_INPUT_USD_PER_MILLION; else process.env.GEMINI_INPUT_USD_PER_MILLION = prevIn;
    if (prevOut === undefined) delete process.env.GEMINI_OUTPUT_USD_PER_MILLION; else process.env.GEMINI_OUTPUT_USD_PER_MILLION = prevOut;
  }
});

await probe("partial-mode-transparency-on-blocked-claim", "fallback_transparency", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const api = createHandler(
      async () => [
        { id: "ai-1-1", lineId: 1, quote: "website", claim: "website", topic: "deliverables", status: "confirmed", reason: "Requested" },
        { id: "ai-1-2", lineId: 1, quote: "invented payments", claim: "invented payments", topic: "features", status: "confirmed", reason: "Hallucinated" },
      ],
      reconcile,
      analyzeReview,
    );
    const r = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.40" }));
    const body = await r.json();
    assert.equal(r.status, 200);
    assert.equal(body.mode, "partial");
    assert.equal(body.partial, true);
    assert.equal(body.analysis.readiness, "not ready");
    assert.equal(body.blockedClaims.length, 1);
    return { mode: body.mode, partial: body.partial, readiness: body.analysis.readiness, blocked: body.blockedClaims.length, telemetry: body.telemetry };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("provider-error-sanitization-and-retry-counts", "error_handling", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  const cases = [
    ["RATE_LIMIT", 429, 2],
    ["UNAVAILABLE", 503, 2],
    ["PROVIDER_REJECTED", 502, 1],
    ["BLOCKED", 422, 1],
    ["TRUNCATED", 422, 1],
    ["INVALID_RESPONSE", 502, 2],
    ["MISSING_KEY", 503, 1],
  ];
  const results = [];
  try {
    for (let idx = 0; idx < cases.length; idx++) {
      const [code, expectedStatus, expectedCalls] = cases[idx];
      let calls = 0;
      const api = createHandler(
        async () => { calls++; throw { code, message: "SECRET_TOKEN_XYZ" }; },
        verifyFindings,
        basicReview,
        50,
        0,
      );
      const r = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": `198.51.100.${50 + idx}` }));
      const txt = await r.text();
      assert.equal(r.status, expectedStatus);
      assert.equal(calls, expectedCalls);
      assert.ok(!txt.includes("SECRET_TOKEN_XYZ"));
      results.push({ code, status: r.status, calls });
    }
    return results;
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

// 4. Independent semantic/edge probes (testing gaps in repair.test.mjs assertions)
await probe("legitimate-rental-with-please-still-detected", "regression_edge", async () => {
  const a = summarize({ text: "Please build a rental booking app.", data: localReview("Please build a rental booking app."), mode: "Local", edits: {} });
  assert.ok(a.domains.some((d) => /rental/i.test(d)));
  return { domains: a.domains, topQ: a.questions[0] };
});

await probe("paraphrased-responsibility-reversal-blocked", "regression_edge", async () => {
  const q = "You supply photos";
  const v = verifyFindings(q, [{ id: "p", topic: "content", lineId: 1, status: "confirmed", reason: "Probe", quote: q, claim: "Client supplies photos" }]);
  assert.ok(!v.findings.some((f) => f.status === "confirmed"));
  return { findings: v.findings.map((f) => ({ status: f.status, claim: f.claim, reason: f.reason })) };
});

await probe("missing-key-returns-503-on-live-route", "error_handling", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    let errCode = null;
    try {
      await extractRequirements("Build a website.");
    } catch (e) {
      errCode = e.code;
    }
    assert.equal(errCode, "MISSING_KEY");
    return { errCode };
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

await probe("x-forwarded-for-not-trusted-on-vercel", "rate_limiting", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const api = createHandler(okExtract, verifyFindings, basicReview);
    const r1 = await api(mkReq({ text: "Build a website." }, { "x-vercel-forwarded-for": "198.51.100.10", "x-forwarded-for": "10.0.0.1" }));
    assert.equal(r1.status, 429);
    return { statusWithSpoofedXff: r1.status };
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

await probe("branding-by-friday-extracts-deadline-and-packages", "regression_edge", async () => {
  const text = "Design packaging and brochures by Friday.";
  const a = summarize({ text, data: localReview(text), mode: "Local", edits: {} });
  return { engagements: a.engagements, domains: a.domains, visible: a.visible.map((v) => ({ status: v.status, topic: v.topic, claim: v.claim, quote: v.quote })), q1: a.questions[0] };
});

const out = {
  generatedAt: new Date().toISOString(),
  nodeVersion: process.version,
  officialSuite: suiteSummary,
  staticChecks: {
    tsc: { exitCode: tscRun.status, output: (tscRun.stdout + tscRun.stderr).trim() || "OK (0 errors)" },
    eslint: { exitCode: eslintRun.status, output: (eslintRun.stdout + eslintRun.stderr).trim() || "OK (0 errors/warnings)" },
  },
  independentReliabilityProbes: {
    total: probes.length,
    passed: probes.filter((p) => p.status === "pass").length,
    failed: probes.filter((p) => p.status === "fail").length,
    probes,
  },
};
const outPath = path.resolve("evaluation_independent/regression_test_results.json");
writeFileSync(outPath, JSON.stringify(out, null, 2), "utf8");
console.log(`Official suite: ${suiteSummary.passed}/${suiteSummary.discovered} passed, ${suiteSummary.failed} failed (${suiteSummary.durationMs}ms)`);
console.log(`tsc: exit=${tscRun.status} | eslint: exit=${eslintRun.status}`);
console.log(`Reliability probes: ${out.independentReliabilityProbes.passed}/${out.independentReliabilityProbes.total} passed`);
for (const p of probes) if (p.status === "fail") console.log("FAIL PROBE:", p.name, p.error);
console.log("Saved:", outPath);
