import assert from "node:assert/strict";
import test from "node:test";
import {POST} from "../../app/api/analyze/route.ts";
import {POST as reply} from "../../app/api/reply/route.ts";
import {POST as transcribe} from "../../app/api/transcribe/route.ts";
import {replay} from "../../lib/workspace/review.ts";
import {needsReview} from "../../lib/verifier/api.ts";

const primary = "gemini-3.1-flash-lite", backup = "gemini-3.5-flash-lite";
const simple = "Build a website.";
const complex = "Build a website with 3 pages. Actually we need 5 pages.";
const extraction = {findings:[{lineId:1,quote:"website",status:"confirmed",claim:"website",topic:"deliverables",reason:"explicit"}]};
function request(body) {
  return new Request("http://localhost/", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
}
function mock(t, ...responses) {
  process.env.GEMINI_API_KEY="test-only";
  process.env.GEMINI_MODEL=primary;
  const models=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    models.push(String(url).split("/models/")[1]?.split(":")[0]);
    let row=responses.shift();
    if(typeof row==="number") return Response.json({error:{code:row,message:"unavailable"}},{status:row});
    if(row==="blocked") return Response.json({promptFeedback:{blockReason:"SAFETY"}});
    if(row==="review"){
      const data=JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
      row={checks:data.findings.map(({id})=>({id,supported:true,reason:"ok",english:""})),missed:[]};
    }
    return Response.json({candidates:[{finishReason:"STOP",content:{role:"model",parts:[{text:JSON.stringify(row)}]}}]});
  });
  return models;
}
test("simple request has one call and no automatic review",async t=>{
  const models=mock(t,extraction);
  const data=await (await POST(request({text:simple}))).json();
  assert.equal(data.mode,"ai");
  assert.equal(data.secondPass,undefined);
  assert.deepEqual(models,[primary]);
});
test("complexity signals distinguish conflicts, conditional scope and mixed languages",()=>{
  const result={findings:[],blockedClaims:[]};
  for(const text of ["3 pages or 5 pages","Include delivery only if paid","Website venum. Payment vendam.","எனக்கு இணையதளம் வேண்டும்."])
    assert.ok(needsReview(text,result));
  assert.ok(needsReview(simple,{...result,partial:true}));
  assert.equal(needsReview(simple,result),false);
});
for(const [name,sequence,expected] of [
  ["automatic review",[extraction,"review"],[primary,primary]],
  ["rate limited first pass",[429,extraction,"review"],[primary,backup,backup]],
  ["rate limited second pass",[extraction,429,"review"],[primary,primary,backup]],
]){
  test(name,async t=>{
    const models=mock(t,...sequence);
    const data=await (await POST(request({text:complex}))).json();
    assert.deepEqual(models,expected);
    assert.equal(data.secondPass,"complete");
    assert.ok(data.checklist.includes("website"));
  });
}
test("both models offline produces a conservative rule-based review, retained on reload",async t=>{
  const models=mock(t,429,503);
  const text="Build a bakery website with a menu page. No online payments.";
  const data=await (await POST(request({text}))).json();
  assert.deepEqual(models,[primary,backup]);
  for(const review of [data,replay(data)]){
    assert.equal(review.mode,"local");
    assert.equal(review.readiness.readyToQuote,false);
    assert.match(review.checklist.join(),/website/);
    assert.doesNotMatch(review.checklist.join(),/payments/);
    for(const f of review.findings.filter(f=>f.quote)) assert.equal(text.slice(f.start,f.end),f.quote);
  }
});
test("a failed second review keeps the first extraction",async t=>{
  const models=mock(t,extraction,503,429);
  const data=await (await POST(request({text:complex}))).json();
  assert.deepEqual(models,[primary,primary,backup]);
  assert.equal(data.secondPass,"unavailable");
  assert.ok(data.checklist.includes("website"));
  assert.equal(data.readiness.readyToQuote,false);
});
test("safety blocks and empty extractions do not trigger fallback",async t=>{
  const models=mock(t,"blocked",{findings:[]});
  for(const code of ["BLOCKED","NO_PROJECT"]){
    const response=await POST(request({text:simple}));
    assert.equal(response.status,422);
    assert.equal((await response.json()).error.code,code);
  }
  assert.deepEqual(models,[primary,primary]);
});
test("reply matching switches models on provider quota",async t=>{
  const models=mock(t,429,{matches:[]});
  const response=await reply(request({reply:"No answer yet",targets:[{id:"budget",label:"Budget?",state:"open",options:[]}]}));
  assert.deepEqual(models,[primary,backup]);
  assert.equal(response.status,200);
});
test("transcription switches models on provider quota",async t=>{
  const models=mock(t,429,{segments:[{text:"Build a site",location:"1"}]});
  const response=await transcribe(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/pdf"},body:"%PDF-1.4 fixture"}));
  assert.deepEqual(models,[primary,backup]);
  assert.equal(response.status,200);
});
