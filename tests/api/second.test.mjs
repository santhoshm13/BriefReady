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

import {reconcile} from "../../lib/analysis/local.ts";
import {replay} from "../../lib/workspace/review.ts";

test("a quoted period isolates tentative follow-ups while later releases stay outside scope",()=>{
  const text="Build a booking app. Maybe add SMS. Payments in phase 2.";
  const items=["Build a booking app.","Maybe add SMS.","Payments in phase 2."].map((quote,i)=>({
    id:String(i),lineId:1,quote,claim:quote,topic:i?"features":"deliverables",status:"confirmed",reason:"test",
  }));
  const first=reconcile(text,items);
  assert.deepEqual(first.findings.map(f=>f.status),["confirmed","unclear","excluded"]);
  const checked=applyCheck(text,first,JSON.stringify({
    checks:items.map(f=>({id:f.id,supported:f.id!=="2",english:"",reason:"Deferred rather than excluded"})),
    missed:[],
  }));
  const review=integratedReview(checked);
  assert.deepEqual(review.checklist,["Build a booking app."]);
  assert.equal(review.findings.find(f=>f.id==="2").status,"excluded");
  assert.deepEqual(replay(review).checklist,review.checklist);
  const shorter = verifyFindings(text,[{...items[2],quote:"Payments",claim:"Payments"}]);
  const audited = applyCheck(text,shorter,JSON.stringify({
    checks:[{id:"2",supported:false,english:"",reason:"Deferred"}],missed:[],
  }));
  assert.equal(audited.findings[0].status,"excluded");
});

test("qualification stays attached within a sentence, including quotes without punctuation",()=>{
  for(const [quote,suffix,expected] of [
    ["Create a gallery."," Maybe add search.","confirmed"],
    ["Create a gallery"," maybe","unclear"],
    ["Create a gallery"," if possible.","unclear"],
    ["Create a gallery"," in phase 2.","excluded"],
    ["Create a gallery;"," later add search.","confirmed"],
    ["Create a gallery."," No login.","confirmed"],
  ]){
    const result=verifyFindings(quote+suffix,[{id:"g",lineId:1,quote,claim:quote,topic:"deliverables",status:"confirmed",reason:"test"}]);
    assert.equal(result.findings[0].status,expected,quote+suffix);
  }
});

test("an assumption about a common feature cannot override a direct exclusion",()=>{
  const text="Create a store without login but include guest checkout.";
  for(const quote of ["without login","login"]){
    const first=verifyFindings(text,[{id:"auth",lineId:1,topic:"features",quote,claim:"login",status:"excluded",reason:"excluded"}]);
    const result=applyCheck(text,first,JSON.stringify({checks:[
      {id:"auth",supported:false,reason:"Common feature",english:""}
    ],missed:[]}));
    assert.equal(result.findings[0].status,"excluded");
    assert.equal(result.findings[0].check,"questioned");
  }
});
