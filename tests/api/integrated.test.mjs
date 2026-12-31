import test from "node:test";
import assert from "node:assert/strict";
import { createHandler } from "../../lib/verifier/api.ts";
import { integratedReview } from "../../lib/workspace/integrated.ts";
import { reconcile } from "../../lib/analysis/local.ts";
import { replay } from "../../lib/workspace/review.ts";
import { bakeryRequest, bakeryCandidates } from "../fixtures/bakery.ts";

function request(text) {
  return new Request("http://localhost/api/analyze",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({text})
  });
}

test("API evidence, telemetry, partial status and outputs survive browser replay", async () => {
  const api = createHandler(async (_, signal, usage) => {
    assert.equal(signal.aborted,false);
    usage({model:"fixture",total:10});
    return bakeryCandidates;
  },reconcile,integratedReview);
  const r = await api(request(bakeryRequest.text));
  assert.equal(r.headers.get("Cache-Control"),"no-store");
  const body = await r.json();
  const review = replay(body);
  assert.equal(review.mode,"partial");
  assert.equal(review.telemetry.usage[0].total,10);
  for (const key of ["checklist","brief","questions","remainingQuestions","insights","readiness"])
    assert.deepEqual(review[key],body[key]);
  const edited = replay(review,review.findings.map(f=>({findingId:f.id,action:"dismiss"})));
  assert.equal(edited.readiness.readyToQuote,false);
  assert.doesNotMatch(review.checklist.join(" "),/5 pages|payment/i);
});

test("domain follow-ups can be answered and disappear when the source is dismissed",()=>{
  const text="Build a booking app";
  const review = integratedReview(reconcile(text,[{...bakeryCandidates[0],claim:text,quote:text}]));
  const gap = review.insights.gaps.find(g=>g.id.includes("booking"));
  assert.ok(gap);
  const answer={findingId:gap.id,action:"confirm",answer:"Requests require approval"};
  assert.match(replay(review,[answer]).brief,/Requests require approval/);
  const removed = replay(review,[answer,{findingId:gap.parentId,action:"dismiss"}]);
  assert.doesNotMatch(removed.brief,/Requests require approval/);
});

test("oversized bodies and quota errors never invoke the provider",async t=>{
  const original=process.env.VERCEL;
  process.env.VERCEL="1";
  t.after(()=>{if(original===undefined) delete process.env.VERCEL; else process.env.VERCEL=original;});
  let calls=0;
  const api=createHandler(async()=>{calls++; return [];},reconcile,integratedReview);
  assert.equal((await api(request("a".repeat(65000)))).status,413);
  for(let i=0;i<13;i++){
    const req=request("Hello there");
    req.headers.set("x-vercel-forwarded-for","192.0.2.1");
    const response=await api(req);
    assert.equal(response.status,i===12?429:422);
  }
  assert.equal(calls,12);
});
