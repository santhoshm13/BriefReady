import test from "node:test";
import assert from "node:assert/strict";
import {alignSources,crossSource} from "../../lib/workspace/sources.ts";
import {buildReview} from "../../lib/rules/index.ts";
test("conflicting documents preserve price origins, edited lines lose old labels",()=>{
 const names=["offer.pdf · page 2","client.webm · ~00:12"];
 const review=buildReview({findings:["₹20000","₹15000"].map((quote,i)=>({id:"q"+i,lineId:i+1,quote,claim:quote,status:"confirmed",topic:"budget"})),blockedClaims:[]});
 assert.deepEqual(crossSource(review,names)[0].evidence.map(e=>e.origin),names);
 assert.deepEqual(alignSources("a\nb","edited\nb",names),["Edited text",names[1]]);
 assert.equal(crossSource(review,[]).length,0);
});
