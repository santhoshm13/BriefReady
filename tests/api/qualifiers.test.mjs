import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../../lib/analysis/local.ts";
import { integratedReview } from "../../lib/workspace/integrated.ts";
import { reviewRows, replay } from "../../lib/workspace/review.ts";

function review(text, entries) {
  const verified = reconcile(text, entries.map(([quote, topic, status = "confirmed"], i) => ({
    id: "s" + i, claim: quote, quote, topic, lineId: 1, status, reason: "fixture",
  })));
  for (const f of verified.findings) assert.equal(text.slice(f.start, f.end), f.quote);
  const api = integratedReview(verified);
  const result = replay(api);
  assert.deepEqual(result.conflicts, api.conflicts);
  assert.deepEqual(result.checklist, api.checklist);
  return { result, rows: reviewRows(result) };
}

test("one mixed timeline, alternative owners and approximate pricing remain open", () => {
  const date = "Deliver before Tuesday, but there is no fixed deadline";
  const owner = "Hosting is yours, or maybe our team will handle it. We'll decide later.";
  const { result, rows } = review("Build a portal ASAP. " + date + ". " + owner + " Budget around $900.", [
    ["portal", "deliverables"], [date, "timeline", "excluded"], [owner, "roles", "excluded"], ["$900", "budget"],
  ]);
  assert.equal(result.conflicts[0].findingId, "conflict-deadline");
  for (const id of ["conflict-deadline", "s2", "s3"])
    assert.equal(rows.find(f => f.id === id)?.status, "unclear");
  assert.ok(rows.some(f => f.quote === "ASAP" && f.status === "unclear"));
  assert.equal(rows.filter(f => f.status === "excluded").length, 0);
  assert.equal(rows.find(f => f.topic === "acceptance")?.status, "missing");
  assert.equal(result.blockedClaims.length, 0);
  assert.equal(result.readiness.readyToQuote, false);
});

test("separate timeline quotes conflict and can be resolved", () => {
  const { result } = review("Launch by Friday. No fixed deadline.", [
    ["by Friday", "timeline"], ["fixed deadline", "timeline", "excluded"],
  ]);
  assert.equal(result.conflicts.length, 1);
  const updated = replay(result, [{findingId:"conflict-deadline", action:"confirm", answer:"Flexible timeline"}]);
  assert.equal(updated.conflicts.length, 0);
});

for (const [no, yes, citation = yes] of [
  ["No admin dashboard required", "administrators must manage orders from a central panel", "central panel"],
  ["No digital payments", "customers can pay through UPI"],
  ["No online payments", "include PayPal"],
  ["No login required", "add login"],
  ["No gallery", "include a gallery"],
]) {
  test("hold both sides of scope conflict: " + no, () => {
    const { result, rows } = review(no + ", but " + yes + ".", [
      [no, "features", "excluded"], [citation, "features"],
    ]);
    assert.equal(result.conflicts.length, 1);
    assert.equal(rows.find(f => f.id === result.conflicts[0].findingId)?.status, "unclear");
    assert.equal(rows.some(f => f.id === "s0" || f.id === "s1"), false);
    assert.deepEqual(result.checklist, []);
    assert.equal(result.blockedClaims.length, 0);
  });
}

for (const [no, yes] of [
  ["No online payments", "cash on delivery"],
  ["No admin panel", "a customer dashboard"],
  ["No card payments", "support UPI"],
]) {
  test("keep distinct alternatives separate: " + no, () => {
    const { result, rows } = review(no + ", but " + yes + ".", [[no, "features", "excluded"], [yes, "features"]]);
    assert.equal(result.conflicts.length, 0);
    assert.equal(rows.find(f => f.id === "s0")?.status, "excluded");
  });
}

test("content assistance does not settle ownership", () => {
  const text = "We need help with the remaining content";
  const { rows } = review(text, [[text, "content"]]);
  assert.equal(rows.find(f => f.id === "s0")?.status, "confirmed");
  assert.equal(rows.find(f => f.id === "content-division")?.status, "missing");
});

test("a tight delivery window raises a schedule question for complex work", () => {
  const { rows } = review("Build an app with live tracking and notifications within three days.", [
    ["app", "deliverables"], ["live tracking", "features"], ["notifications", "features"],
    ["within three days", "timeline", "unclear"],
  ]);
  assert.ok(rows.some(f => f.id === "schedule"));
});

test("a standalone flexible schedule is unclear without an invented conflict", () => {
  const { rows, result } = review("No hard deadline.", [["No hard deadline", "timeline", "excluded"]]);
  assert.equal(result.conflicts.length, 0);
  assert.equal(rows.find(f => f.id === "s0")?.status, "unclear");
});

test("restaurant guest access conflicts with login, while pickup and a ceiling are firm", () => {
  const {rows,result} = review("I need a premium-looking restaurant website with online ordering. Customers should be able to order without creating an account, but login must be compulsory before placing any order. No home delivery, only pickup. Budget cannot exceed ₹40,000.", [
    ["premium-looking restaurant website","deliverables"],["online ordering","features"],
    ["order without creating an account","features","excluded"],["login must be compulsory before placing any order","features"],
    ["No home delivery","features","excluded"],["only pickup","features","excluded"],["Budget cannot exceed ₹40,000","budget","excluded"],
  ]);
  assert.ok(result.conflicts.some(c=>c.findingId==="conflict-access"));
  assert.doesNotMatch(result.checklist.join(" "),/login|without|premium/i);
  assert.equal(rows.find(f=>f.claim==="premium-looking")?.status,"unclear");
  assert.equal(rows.find(f=>f.claim==="restaurant website")?.status,"confirmed");
  assert.equal(rows.find(f=>f.id==="s4")?.status,"excluded");
  for(const id of ["s5","s6"]) assert.equal(rows.find(f=>f.id===id)?.status,"confirmed");
  assert.ok(!rows.some(f=>f.id==="fulfilment"));
});

test("booking fees do not commission advisory work or settle a payment contradiction", () => {
  const {rows,result} = review("Hospital appointment booking website. No online payments required, but patients must pay a consultation fee through Razorpay before booking. We'll provide doctor details.", [
    ["Hospital appointment booking website","deliverables"],["No online payments required","features","excluded"],
    ["patients must pay a consultation fee through Razorpay before booking","features"],["We'll provide doctor details","content"]
  ]);
  assert.equal(rows.find(f=>f.id==="s3")?.status,"confirmed");
  assert.ok(result.conflicts.length);
  assert.ok(!rows.some(f=>/merchant account|consultation outcome/i.test(f.claim)));
});

test("merge adjacent modifiers while keeping the unresolved event date visible",()=>{
  const {rows}=review("Our budget is around ₹25,000, possibly more. The event date is not finalized.",[
    ["budget is around ₹25,000","budget","unclear"],["possibly more","budget","unclear"],["event date is not finalized","timeline","excluded"]
  ]);
  assert.equal(rows.filter(f=>f.topic==="budget").length,1);
  assert.equal(rows.find(f=>f.id==="s2")?.status,"unclear");
});

test("support bot tracking orders does not create a shipping workflow",()=>{
  const {rows,result}=review("AI chatbot that tracks orders. We don't want any third-party APIs, but please integrate Gemini. We might provide training documents.",[
    ["AI chatbot","deliverables"],["tracks orders","features"],["don't want any third-party APIs","features","excluded"],
    ["integrate Gemini","features"],["might provide training documents","content","unclear"]
  ]);
  assert.ok(result.conflicts.length);
  assert.doesNotMatch(result.checklist.join(" "),/Gemini/i);
  assert.ok(!rows.some(f=>/fulfilment method|API costs|Knowledge sources/i.test(f.claim)));
});

test("marketplace seller permissions, settlement and shipping",()=>{
  const {rows,result}=review("Build a marketplace. Multiple sellers can upload products and manage inventory. No seller dashboard is required, but every seller must have a dedicated dashboard to manage their store. Everything else should be taken care of by your team.",[
    ["marketplace","deliverables"],["Multiple sellers can upload products","features"],["manage inventory","features"],
    ["No seller dashboard is required","features","excluded"],["every seller must have a dedicated dashboard to manage their store","features"],
    ["Everything else should be taken care of by your team","roles"]
  ]);
  assert.ok(result.conflicts.length);
  assert.equal(rows.find(f=>f.id==="s5")?.status,"unclear");
  assert.ok(!rows.some(f=>f.claim==="Listing management"));
  for(const id of ["seller-settlement","seller-shipping"]) assert.ok(rows.some(f=>f.id===id));
});

test("alternatives outside ecommerce and hard caps retain positive meaning",()=>{
  const {rows}=review("No emails, only SMS. The budget must not exceed $800.",[
    ["No emails","features","excluded"],["only SMS","features","excluded"],["The budget must not exceed $800","budget","excluded"]
  ]);
  assert.deepEqual(["s0","s1","s2"].map(id=>rows.find(f=>f.id===id)?.status),["excluded","confirmed","confirmed"]);
});

test("guest booking and staff authentication are compatible",()=>{
  const {rows,result}=review("Allow guest booking. Staff login is mandatory.",[
    ["guest booking","features"],["Staff login is mandatory","features"]
  ]);
  assert.equal(result.conflicts.length,0);
  assert.ok(rows.some(f=>f.id==="s0" && f.status==="confirmed"));
});

test("a separate conditional sentence does not make a deadline conditional",()=>{
  const {rows}=review("Maybe add exports. Launch ASAP. We require 100% accuracy.",[
    ["Maybe add exports","features","unclear"],["Launch ASAP","timeline","unclear"],["100% accuracy","acceptance"]
  ]);
  assert.equal(rows.find(f=>f.id==="s1")?.phase,undefined);
  assert.equal(rows.find(f=>f.id==="s2")?.status,"unclear");
});

test("keep negative guest permissions and tentative commitments out of the checklist",()=>{
  const {rows,result}=review("Customers cannot order without an account. We might supply supplier profiles.",[
    ["order without an account","features","excluded"],["We might supply supplier profiles","content","unclear"]
  ]);
  assert.equal(rows.find(f=>f.id==="s0")?.status,"excluded");
  assert.equal(rows.find(f=>f.id==="s1")?.status,"unclear");
  assert.deepEqual(result.checklist,[]);
});
