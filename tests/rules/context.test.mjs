import {reconcile} from "../../lib/analysis/local.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {verifyFindings} from "../../lib/verifier/index.ts";
import {findConflicts,dependencies} from "../../lib/rules/checks.ts";
import {context} from "../../lib/rules/questions.ts";

for (const subject of ["Our competitor has", "Their app offers", "The reference site includes", "We originally requested", "Subject to funding, add"])
  for (const quote of ["online payments","live tracking","bookings","file sharing","customer login","chat"]) {
    const text = subject+" "+quote+". We need a catalogue.";
    test(text,()=>{
      const candidates=[quote,"catalogue"].map((q,i)=>({id:String(i),lineId:1,claim:q,quote:q,topic:"features",status:"confirmed",reason:""}));
      const {findings}=verifyFindings(text,candidates);
      assert.deepEqual(findings.map(f=>f.status),["unclear","confirmed"]);
    });
  }
test("a trailing exclusion does not cancel earlier requested work",()=>{
  const text="Design a logo in SVG and PNG, no website.";
  const findings=reconcile(text,["Design a logo","in SVG and PNG","no website"].map((quote,index)=>({
    quote,lineId:1,claim:quote,status:index===2?"excluded":"confirmed",topic:"deliverables",id:String(index),reason:""
  }))).findings;
  assert.deepEqual(findings.slice(0,3).map(f=>f.status),["confirmed","confirmed","excluded"]);
});
const fact=(text,topic="deliverables",status="confirmed")=>({id:text,text,topic,status,origin:"source"});
test("ISO deadlines, equivalent dates, written quantities, and large rush jobs",()=>{
  assert.equal(findConflicts([fact("2027-03-10","timeline"),fact("2027-04-10","timeline")]).length,1);
  assert.equal(findConflicts([fact("2027-03-10","timeline"),fact("10 March 2027","timeline")]).length,0);
  assert.equal(findConflicts([fact("1000 USD","budget"),fact("$1k","budget")]).length,0);
  assert.equal(findConflicts([fact("1000 USD","budget"),fact("$2k","budget")]).length,1);
  assert.equal(findConflicts([fact("fourteen pages"),fact("16 pages")]).length,1);
  assert.ok(dependencies([fact("100-page website"),fact("Tomorrow","timeline")],context("website")).some(x=>x.key==="schedule"));
  assert.ok(dependencies([fact("Home delivery","features"),fact("address collection","features","excluded")],context("store")).some(x=>x.key==="address-method"));
});
