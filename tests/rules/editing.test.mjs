import test from "node:test";
import assert from "node:assert/strict";
import {buildReview} from "../../lib/rules/index.ts";
import {replay,reviewRows} from "../../lib/workspace/review.ts";
import {formatQuestions} from "../../lib/outputs/index.ts";
import {measure} from "../../lib/ai/metrics.ts";
import {bakeryRequest,bakeryCandidates} from "../fixtures/bakery.ts";
import {reconcile} from "../../lib/analysis/local.ts";
import {auditEvidence} from "../../lib/ai/audit.ts";

test("manual additions survive replay without invented evidence, disappear on undo, and respect exclusions",()=>{
  const base=buildReview(reconcile(bakeryRequest.text,bakeryCandidates));
  const confirm=answer=>[{findingId:"manual:features:123",action:"confirm",answer}];
  const next=replay(base,confirm("Product filters"));
  assert.match(next.checklist.join(),/Product filters \(user supplied\)/);
  assert.ok(reviewRows(next).some(f=>f.claim==="Product filters" && f.manual && !f.quote));
  assert.deepEqual(replay(JSON.parse(JSON.stringify(next))).brief,next.brief);
  assert.deepEqual(auditEvidence(bakeryRequest.text,next),auditEvidence(bakeryRequest.text,base));
  assert.deepEqual(replay(next,[]).checklist,base.checklist);
  assert.equal(replay(next,confirm("No payments")).decisions.length,0);
  assert.equal(replay(next,confirm("TBC")).decisions.length,0);
});
test("free text questions have no duplicate Other, full choices keep one",()=>{
  const format=options=>formatQuestions([{question:"What files are available?",options}]);
  assert.doesNotMatch(format(["Other"]),/Other/);
  assert.equal(format(["PNG","PDF","SVG","Other"]).match(/Other/g).length,1);
});
test("metrics distinguish omissions, unsupported confirmations and mislabeling",()=>{
  const stats=measure(5,"SMS",[{claim:"SMS",quote:"SMS",lineId:1,start:0,end:3,status:"confirmed"}]);
  assert.equal(stats.missed,2);
  assert.equal(stats.correct,0);
  assert.equal(stats.exact,1);
  assert.deepEqual(stats.falseClaims,["SMS"]);
});
