import assert from "node:assert/strict";
import test from "node:test";
import { bakeryVerified } from "./fixtures/bakery.ts";
import { buildReview, updateDecision } from "../lib/rules/index.ts";
import { replay } from "../lib/workspace/review.ts";
import { applyReply, replyTargets, validateMatches } from "../lib/workspace/reply.ts";

const initial = buildReview(bakeryVerified);
const targets = replyTargets(initial);
const match = (id,quote,kind="answer") => ({id,quote,kind});

test("approval regenerates the brief, checklist, questions and readiness without mutating evidence", () => {
  const answers = [
    ["method","Delivery"], ["delivery-area","within 5 km"], ["delivery-fee","Free delivery above ₹500"],
    ["content","Client supplies copy and photos"], ["budget","₹25,000"], ["timeline","19 March 2027"],
  ];
  let review = initial;
  assert.equal(applyReply(review,"delivery-area","within 5 km"),undefined);
  for (const [id,value] of answers) {
    review = applyReply(review,id,value);
    assert.ok(review);
    assert.ok(!review.questions.some(q => q.findingId === id));
  }
  assert.equal(initial.decisions.length,0);
  assert.ok(review.readiness.readyToQuote);
  assert.match(review.brief,/₹25,000/);
  assert.match(review.checklist.join(" "),/Free delivery above ₹500/);
  assert.deepEqual(replay(review),review);
  assert.equal(applyReply(review,"budget","₹30,000"),undefined);
  const changed = replay(review,updateDecision(review.decisions,"method",
    {action:"confirm",findingId:"method",answer:"Pickup only"}));
  assert.doesNotMatch(changed.brief,/5 km|₹500/);
  assert.match(changed.brief,/₹25,000/);
});

test("changed scope, unsupported evidence, stale IDs and unmatched items cannot silently overwrite work", () => {
  const text = "Add online payments. Delete the site. New logo.";
  assert.deepEqual(validateMatches(text,targets,[match("pay","Add online payments"),
    match("site","Delete the site"),match("invented","New logo")]).map(r=>r.kind),
    ["conflict","conflict","unmatched"]);
  assert.throws(()=>validateMatches(text,targets,[match("budget","₹500")]),/evidence/);
  assert.equal(applyReply(initial,"pay","Include now"),undefined);
  assert.equal(applyReply(initial,"timeline","tomorrow"),undefined);
});

test("multiple amounts and stripped qualifications stay on hold", () => {
  assert.equal(validateMatches("Budget ₹5000",targets,[match("budget","₹500")])[0].kind,"unclear");
  const reply = "Maybe pickup. No delivery. ₹200 or ₹300.";
  const rows = validateMatches(reply,targets,[match("method","pickup"),match("method","delivery"),
    match("budget","₹200"),match("budget","₹300")]);
  assert.ok(rows.every(r=>r.kind!=="answer"));
  assert.deepEqual(validateMatches("₹200. ₹300.",targets,[match("budget","₹200"),match("budget","₹300")])
    .map(r=>r.kind),["conflict","conflict"]);
});

test("numbered letters use the original question order even when the model drops numbering", () => {
  const rows = validateMatches("1. B\n3) A\n99. C",targets,[match("method","B"),match("content","A")]);
  assert.deepEqual(rows.map(s=>[s.id,s.answer,s.kind]),[
    ["method","Delivery","answer"],["content","Client","answer"],["","99. C","unmatched"],
  ]);
  assert.equal(validateMatches("B",targets,[match("method","B")])[0].kind,"unclear");
});

test("an unmatched exact option maps only to a unique open question", () => {
  const pickup = match("","Pickup only","unmatched");
  const [row] = validateMatches("Pickup only.",targets,[pickup]);
  assert.equal(row.id,"method");
  assert.equal(row.kind,"answer");
  assert.equal(validateMatches("Pickup only.",[...targets,targets[0]],[pickup])[0].kind,"unmatched");
  assert.equal(validateMatches("Maybe pickup only.",targets,[match("","pickup only","unmatched")])[0].kind,"unmatched");
});

test("confirmed standard ordering without a separate qualifier still opens fulfilment", () => {
  const findings = bakeryVerified.findings.filter(f => f.id !== "method").map(f =>
    f.id === "orders" ? {...f,claim:"Standard online ordering"} : f);
  const review = buildReview({...bakeryVerified,findings});
  const [row] = validateMatches("Pickup only.",replyTargets(review),[match("","Pickup only","unmatched")]);
  assert.equal(row.id,"fulfilment");
  const updated = applyReply(review,row.id,row.answer);
  assert.match(updated.brief,/Pickup only/);
  assert.ok(!updated.questions.some(q => q.findingId==="fulfilment"));
});

test("queued questions retain stable identifiers", () => {
  const review = applyReply(initial,"method","Both");
  const queued = {...review,questions:review.questions.slice(0,1),remainingQuestions:review.questions.slice(1)};
  assert.ok(replyTargets(queued).some(t=>t.id==="budget"));
  assert.match(applyReply(queued,"budget","₹10,000").brief,/₹10,000/);
});
