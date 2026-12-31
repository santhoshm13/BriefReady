import test from "node:test";
import assert from "node:assert/strict";
import {createHandler} from "../../lib/verifier/api.ts";
import {integratedReview} from "../../lib/workspace/integrated.ts";
import {applyCheck} from "../../lib/ai/second.ts";
import {verifyFindings} from "../../lib/verifier/index.ts";
test("review outage preserves findings but blocks quotation readiness",async()=>{
  const handler=createHandler(async()=>[{quote:"website",claim:"website",id:"1",lineId:1,topic:"deliverables",status:"confirmed",reason:"explicit"}],
    verifyFindings,integratedReview,1000,0,async()=>{throw Error("timeout");});
  const response=await handler(new Request("http://localhost/api/analyze",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text:"Build a website",deep:true})}));
  const result=await response.json();
  assert.equal(result.secondPass,"unavailable");assert.equal(result.readiness.readyToQuote,false);
  assert.equal(result.checklist[0],"website");
});
const text="Our competitor uses chat. Build a map.\nNo login.";
const first=verifyFindings(text,[{id:"a",quote:"chat",claim:"chat",lineId:1,status:"confirmed",topic:"features",reason:"test"}]);
test("reviewer cannot auto-confirm missing details, invent evidence or mutate original",()=>{
  const result=applyCheck(text,first,JSON.stringify({checks:[{id:"a",supported:false,reason:"reference",english:""}],missed:["map","login","payments"].map((quote,i)=>({quote,lineId:i?2:1,topic:"features",english:""}))}));
  assert.deepEqual(result.findings.map(f=>f.check),["questioned","missed","missed"]);
  assert.ok(result.findings.every(f=>f.status==="unclear"));
  assert.equal(result.blockedClaims.length,1);
  assert.equal(first.findings.length,1);
  assert.throws(()=>applyCheck(text,first,'{"checks":[],"missed":[]}'));
});
