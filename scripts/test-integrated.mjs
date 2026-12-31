import {readFileSync, writeFileSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";
import {replay} from "../lib/workspace/review.ts";
import {isDeepStrictEqual} from "node:util";

const base = process.env.BRIEFREADY_URL || "http://127.0.0.1:3210";
const ids = process.argv.slice(2).map(Number);
const file = "gemini-run-" + Date.now() + ".json";
const run = {started:new Date().toISOString(),results:[]};
console.log(file);
for (const {id,input} of JSON.parse(readFileSync("tests/fixtures/cases.json","utf8"))) {
  if (ids.length && !ids.includes(id)) continue;
  const start = Date.now();
  const row = {id,input};
  try {
    const r = await fetch(new URL("/api/analyze",base),{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({text:input}),signal:AbortSignal.timeout(60000)
    });
    const body = await r.json();
    row.status = r.status;
    row.ms = Date.now()-start;
    if (id === 14 && r.status === 422 && body.error?.code === "NO_PROJECT") {
      row.noProject = true;
      row.findings = [];
    } else if (!r.ok) {
      row.error = body.error?.code || "HTTP_ERROR";
    } else {
      const review = replay(body);
      row.consistent = ["brief","questions","remainingQuestions","checklist","readiness","coverage","warnings"]
        .every(k=>isDeepStrictEqual(review[k],body[k]));
      row.findings = body.findings.filter(f=>f.status!=="missing");
      row.review = review;
      row.exact = row.findings.every(f=>input.slice(f.start,f.end)===f.quote &&
        input.split("\n")[f.lineId-1]?.includes(f.quote));
      if (!row.exact || !row.consistent) row.error="INCONSISTENT";
    }
  } catch (e) { row.error=e.name; }
  console.log(id,row.status,row.error||row.review?.mode||"no project",row.ms);
  run.results.push(row);
  writeFileSync(file,JSON.stringify(run,null,2));
  if (row.error) process.exitCode=1;
  if (row.error==="PROVIDER_REJECTED" || row.error==="MISSING_KEY") break;
  if (id!==15) await wait(4200);
}
