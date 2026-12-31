import assert from "node:assert/strict";
import test from "node:test";
import {verifyFindings} from "../../lib/verifier/index.ts";
import {buildReview} from "../../lib/rules/index.ts";
import {risks,criteria} from "../../lib/rules/guidance.ts";
const row=(quote,index)=>({id:"f"+index,quote,claim:quote,topic:index?"features":"deliverables",lineId:index+1,status:"confirmed",reason:"Explicit"});
test("provider follow-ups disappear when payment setup changes",()=>{
 const base={findings:["Site","Online payments"].map(row),blockedClaims:[]};
 const decisions=["Stripe","Setup still required","Business owner"].map((answer,i)=>({findingId:["payment-provider","merchant-account","merchant-owner"][i],action:"confirm",answer}));
 assert.ok(risks(buildReview(base,decisions.slice(0,2))).some(x=>x.id==="merchant-owner"));
 assert.ok(!buildReview(base,[decisions[0],{...decisions[1],answer:"Verified account ready"},decisions[2]]).decisions.some(d=>d.findingId==="merchant-owner"));
});
test("suggestions stay out of the brief until approved",()=>{
 const r=buildReview({findings:["Website","Contact form"].map(row),blockedClaims:[]});
 assert.match(criteria(r)[0],/inbox/);assert.doesNotMatch(r.brief,/inbox/);
});
test("Tamil and Tanglish negations survive short quotes",()=>{
 for(const line of ["Payment vendam.","Payment வேண்டாம்."])
   assert.equal(verifyFindings(line,[row("Payment",0)]).findings[0].status,"excluded");
});
