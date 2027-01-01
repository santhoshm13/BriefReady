import test from "node:test";
import assert from "node:assert/strict";
import { bakeryCandidates, bakeryRequest } from "./fixtures/bakery.ts";
import { buildReview } from "../lib/rules/index.ts";
import { formatQuestions } from "../lib/outputs/index.ts";
import { reviewRows, replay } from "../lib/workspace/review.ts";
import { verifyFindings } from "../lib/workspace/verify.ts";
import { auditEvidence } from "../lib/ai/audit.ts";

test("Both on an extracted order fulfilment detail opens delivery decisions until pickup replaces it", () => {
  const verified = verifyFindings(bakeryRequest.text, bakeryCandidates);
  verified.findings.find(f => f.id === "method").claim = "Order fulfilment details";
  const method = answer => ({findingId:"method", action:"confirm", answer});
  const both = buildReview(verified, [method("Both")]);
  const delivery = review => review.quoteGuidance.steps.map(s => s.findingId).filter(id => id.startsWith("delivery-"));
  assert.deepEqual(delivery(both), ["delivery-area", "delivery-fee"]);
  assert.deepEqual(delivery(replay(both, [method("Pickup only")])), []);
});

test("audit counts only extractions and distinguishes rejected claims from mismatched quotes", () => {
  const text = bakeryRequest.text.replace("\n", "\r\n");
  const verified = verifyFindings(text, [...bakeryCandidates, {
    ...bakeryCandidates[0], id: "fabricated", quote:"not in request"
  }]);
  const result = buildReview(verified, [{findingId:"method",action:"confirm",answer:"Pickup"}]);
  const audit = auditEvidence(text,result);
  assert.equal(audit.total,6);
  assert.equal(audit.passed,4);
  assert.equal(audit.blocked,2);
  assert.equal(audit.matched,5);
  assert.equal(audit.rows.find(r=>r.item.id==="fabricated").evidence,null);
  assert.ok(audit.rows.find(r=>r.item.id==="pages").blockedReason);
  for(const row of audit.rows.filter(r=>r.evidence)) {
    assert.equal(text.slice(row.evidence.start,row.evidence.end),row.item.quote);
  }
  assert.deepEqual(auditEvidence(text,buildReview(verified,[])),audit);
});

test("preserves offsets, blocks invented numbers, separates exclusions in export", () => {
  const text = bakeryRequest.text.replace("\n", "\r\n");
  const verified = verifyFindings(text, bakeryCandidates);
  assert.equal(verified.blockedClaims.length, 1);
  for (const f of verified.findings) assert.equal(text.slice(f.start, f.end), f.quote);
  const result = buildReview(verified, []);
  assert.equal(result.coverage, 2);
  assert.deepEqual(result.checklist, ["Bakery website", "Online ordering"]);
  assert.match(result.brief, /Outside current scope\n- Online payments/);
  assert.doesNotMatch(result.brief.split("Outside current scope")[0], /payment|5 pages/i);
});

test("manual decisions update all derived outputs without changing source findings", () => {
  const verified = verifyFindings(bakeryRequest.text, bakeryCandidates);
  const updated = buildReview(verified, [
    { action: "confirm", findingId: "method", answer: "Pickup only" },
    { action: "dismiss", findingId: "budget" },
  ]);
  assert.match(updated.brief, /Pickup only \(user supplied\)/);
  assert.ok(updated.checklist.some((s) => s.includes("Pickup only")));
  assert.ok(!updated.questions.some((q) => ["method", "budget"].includes(q.findingId)));
  assert.match(formatQuestions(updated.questions, "email"), /^Subject:/);
  assert.doesNotMatch(formatQuestions(updated.questions, "whatsapp"), /^Subject:/);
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
  assert.deepEqual(result.questions[0].options, ["3 pages", "5 pages", "Propose another value", "Other"]);
});

test("protects against unsupported quotes and stripped negations", () => {
  const candidate = { ...bakeryCandidates[1], quote: "online payments", claim: "Online payments" };
  const negative = verifyFindings("Do not include online payments", [candidate]);
  assert.equal(negative.findings[0].status,"excluded");
  assert.deepEqual(buildReview(negative).checklist,[]);
  assert.equal(verifyFindings("Do not include checkout", [candidate]).blockedClaims.length,1);
});

test("held counts never appear as confirmed rows and answers survive reload", () => {
  const candidates = ["3 pages","5 pages"].map((quote, i)=>({...bakeryCandidates[0],id:String(i),claim:quote,quote,lineId:i+1}));
  const result=buildReview(verifyFindings("3 pages\n5 pages",candidates));
  assert.equal(reviewRows(result).some(f=>f.status==="confirmed"),false);
  const resolved=replay(result,[{findingId:"conflict-page",action:"confirm",answer:"5 pages"}]);
  assert.deepEqual(replay(resolved),resolved);
  assert.equal(reviewRows(resolved).filter(f=>f.status==="confirmed").length,1);
  assert.equal(replay(resolved,[]).conflicts.length,1);
});

test("Gemini deployment wording includes builder work and excludes client work",()=>{
  for(const [claim,expected] of [["Freelancer deploys to client hosting",1],["Client deploys to own hosting",0]]) {
    const item={...bakeryCandidates[0],topic:"roles",quote:claim,claim};
    assert.equal(buildReview(verifyFindings(claim,[item])).checklist.length,expected);
  }
});

import { readSnapshot, withQuestionEdits } from "../lib/workspace/projects.ts";
import { replyTargets } from "../lib/workspace/reply.ts";

test("version edits reach reply matching without changing another snapshot or stale questions", () => {
  const result = buildReview(verifyFindings(bakeryRequest.text, bakeryCandidates));
  const snapshot = {text:bakeryRequest.text,source:bakeryRequest.text,result};
  const q = result.questions[0];
  const edit = {baseQuestion:q.question,baseOptions:q.options,question:"Which option fits?",options:["One","Two"]};
  const customCopy = {email:{base:"Original",value:"Edited"}};
  const saved = readSnapshot({...snapshot,questionEdits:{[q.findingId]:edit},customCopy});
  const target = draft => replyTargets(withQuestionEdits(draft.result,draft.questionEdits))[0];
  assert.equal(target(saved).label,edit.question);
  assert.deepEqual(target(saved).options,edit.options);
  assert.deepEqual(saved.customCopy,customCopy);
  assert.equal(target(readSnapshot(snapshot)).label,q.question);
  assert.equal(target(readSnapshot({...snapshot,questionEdits:{[q.findingId]:{...edit,baseQuestion:"old"}}})).label,q.question);
  assert.equal(target(readSnapshot({...snapshot,questionEdits:"bad"})).label,q.question);
});

import { reconcile } from "../lib/analysis/local.ts";
import { integratedReview } from "../lib/workspace/integrated.ts";

test("a quoted request verb does not turn an unresolved style into a checklist promise", () => {
  const text = "Build a modern bakery website";
  const item = {id:"site",claim:text,quote:text,topic:"deliverables",status:"confirmed",lineId:1,reason:"Requested"};
  const style = {...item,id:"style",claim:"modern",quote:"modern",topic:"features",status:"unclear"};
  for (const input of [[item],[item,style]]) {
    const review = integratedReview(reconcile(text,input));
    assert.deepEqual(review.checklist,["Build a bakery website"]);
    assert.equal(review.findings.find(f=>f.id==="site").quote,text);
    assert.equal(review.findings.filter(f=>f.quote==="modern" && f.status==="unclear").length,1);
  }
});
