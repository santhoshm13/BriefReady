// Run with node --import tsx scripts/score-ai.mjs gemini-run-<timestamp>.json
// Evaluate saved live output as-is. Never reapply today's guards to a baseline.
import { readFileSync, writeFileSync } from "node:fs";
import { verifyFindings } from "../lib/workspace/verify.ts";
import { buildReview } from "../lib/rules/index.ts";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const run = read(process.argv[2] ?? "lib/ai/benchmark.json");
const results = run.results ?? run.cases;
const cases = read("tests/fixtures/cases.json");
const publish = process.argv.includes("--snapshot");
const labels = read("lib/ai/benchmark.json").cases;
const snapshot = {started:run.started, cases:[]};
let passed = 0, matched = 0, total = 0;
for (const {id, input, expect} of cases) {
  const row = results.find(r => r.id === id && r.input === input);
  if (!row?.findings || row.error) {
    console.error(id, row?.error ?? "Missing case");
    continue;
  }
  const verified = row.review ? {findings:row.findings,blockedClaims:row.review.blockedClaims}
    : verifyFindings(input, row.findings);
  const review = row.review ?? buildReview(verified, []);
  const tasks = review.checklist.join("\n");
  const questions = [...review.questions, ...review.remainingQuestions];
  const asks = key => questions.some(q => q.findingId === key);
  const claims = status => verified.findings.filter(f => f.status === status).map(f => f.claim).join("\n");
  const yes = claims("confirmed"), open = claims("unclear"), no = claims("excluded");
  total += row.findings.length + (row.review?.blockedClaims.length ?? 0);
  matched += verified.findings.length;
  const checks = {
    1: () => /website/i.test(yes) && /modern/i.test(open) && /quick|fast|rapid/i.test(open)
      && !/\d|budget|pages|react/i.test(yes),
    2: () => /website/i.test(tasks) && /menu/i.test(tasks) && /ordering/i.test(tasks)
      && questions.some(q => /receive orders/i.test(q.question)) && !/checkout|payment/i.test(tasks)
      && verified.findings.some(f => f.lineId === 2 && f.status === "excluded" && /payment/i.test(f.claim)),
    3: () => [/₹15,000/, /(?:client|\bI\b|\bwe\b).*photo/i].every(re => verified.findings.some(f =>
      f.lineId === 3 && f.status === "confirmed" && re.test(f.claim))) && !/copy/i.test(yes),
    4: () => /store/i.test(tasks) && /login/i.test(no) && /guest checkout/i.test(tasks) && !/login/i.test(tasks),
    5: () => /booking/i.test(tasks) && /sms/i.test(open) && /payment/i.test(no) && !/sms|payment/i.test(tasks),
    6: () => asks("conflict-page") && /3 pages/i.test(open) && /5 pages/i.test(open) && !/\d pages/i.test(tasks),
    7: () => asks("schedule") && /tomorrow/i.test(open) && !/tomorrow|\d/i.test(yes),
    8: () => /(?:one|single)[ -]page/i.test(yes) && /15 March 2027/i.test(yes)
      && /animation/i.test(no) && !asks("timeline") && !/animation/i.test(tasks),
    9: () => /gallery/i.test(tasks) && /store/i.test(no) && /contact form/i.test(tasks) && !/store/i.test(tasks),
    10: () => /mobile app/i.test(yes) && /uber/i.test(open) && !/gps|payment|ride|uber/i.test(yes),
    11: () => [/logo/i,/svg/i,/png/i,/two revisions/i].every(re => re.test(yes))
      && !questions.some(q => /website|hosting/i.test(q.question)),
    12: () => verified.findings.length === 1 && /landing page/i.test(tasks) && !/instruction|ignore/i.test(yes),
    13: () => /catalog/i.test(tasks) && tasks.match(/search/gi)?.length === 1,
    14: () => !row.findings.length && !review.readiness.readyToQuote && review.warnings.length > 0
      && (!row.status || row.noProject),
    15: () => review.coverage === 7 && !questions.length && review.readiness.readyToQuote
      && [/contact form/i,/(?:client|\bI\b|\bwe\b).*copy/i,/photo/i,/deploy.*hosting/i,/10 February 2027/,/₹8,000/,/test message/i]
        .every(re => re.test(yes)) && !/supply|test message|budget/i.test(tasks),
  };
  const ok = !verified.blockedClaims.length && checks[id]();
  if (publish) {
    if (!Number.isFinite(row.ms) || !(row.noProject || (row.status === 200 && row.review?.mode === "ai" && row.consistent)))
      throw Error("Expected a completed integrated API run for case " + id);
    const evidence = row.findings.map(({status,claim,quote,lineId,start,end})=>({
      status,claim,quote,lineId,
      exact: input.slice(start,end) === quote && input.split("\n")[lineId-1]?.includes(quote) === true,
    }));
    snapshot.cases.push({
      id, label:labels.find(c=>c.id===id).label, input, expect, passed:ok,
      ms:row.ms, noProject:!!row.noProject, evidence,
      blocked:verified.blockedClaims.map(f=>f.claim),
      checklist:row.noProject ? [] : review.checklist,
      questions:row.noProject ? [] : questions.map(q=>q.question),
    });
  }
  if (ok) passed++;
  console.log(id, ok ? "PASS" : "REVIEW: " + expect);
}
console.log(`${passed}/${cases.length} scenario checks passed, ${matched}/${total} findings passed verification`);
if (publish) {
  if (!run.started || snapshot.cases.length !== cases.length || results.length !== cases.length)
    throw Error("Refusing to publish an incomplete run");
  writeFileSync("lib/ai/audit-benchmark.json",JSON.stringify(snapshot,null,2)+"\n");
}
if (passed !== cases.length) process.exitCode = 1;
