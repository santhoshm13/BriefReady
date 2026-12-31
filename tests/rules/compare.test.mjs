import test from "node:test";
import assert from "node:assert/strict";
import {compareScope} from "../../lib/workspace/compare.ts";
import {buildReview} from "../../lib/rules/index.ts";
const create=(text,topic="deliverables")=>buildReview({findings:[{topic,id:"a",quote:text,claim:text,lineId:1,status:"confirmed",start:0,end:text.length}],blockedClaims:[]});
test("scope comparison separates changed tasks from spelling and pricing",()=>{
  const before=create("Website");
  assert.deepEqual(compareScope(before,create("Website.")).extra,[]);
  assert.deepEqual(compareScope(before,create("Online store")).extra,["Online store"]);
  const change=compareScope(create("₹15,000","budget"),create("₹25,000","budget"));
  assert.equal(change.changes[0].removed[0],"₹15,000");assert.equal(change.message,"");
});
