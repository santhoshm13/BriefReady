import assert from "node:assert/strict";
import {POST} from "../app/api/analyze/route.ts";
const cases=[
 ["My competitor has online payments. I only want a catalogue and search.",/catalog/i,/payment/i],
 ["Bakery ku oru website venum. Online payment vendam. Next month launch pannanum.",/website/i,/payment/i],
 ["எனக்கு ஒரு இணையதளம் வேண்டும். ஆன்லைன் பணம் வேண்டாம்.",/இணையதளம்/,/பணம்/],
];
for(const [text,yes,no] of cases){
  const response=await POST(new Request("http://localhost/api/analyze",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text,deep:true})}));
  const data=await response.json();
  console.log(response.status,data.secondPass,data.checklist,data.findings?.filter(f=>f.english).map(f=>f.english),data.error?.code);
  try{
    assert.equal(data.secondPass,"complete");
    assert.match(data.checklist.join(),yes);
    assert.doesNotMatch(data.checklist.join(),no);
    assert.ok(data.findings.every(f=>!f.quote||text.slice(f.start,f.end)===f.quote));
  }catch{process.exitCode=1;console.log(data.findings?.filter(f=>f.quote).map(f=>[f.status,f.quote,f.reason]));}
}
