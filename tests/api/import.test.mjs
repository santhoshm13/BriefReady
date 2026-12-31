import assert from "node:assert/strict";
import test from "node:test";
import {importHandler} from "../../lib/ai/transcribe.ts";
import {fileLimit} from "../../lib/imports.ts";

function request(body,type="application/pdf"){
  return new Request("http://localhost/api/transcribe",{method:"POST",headers:{"content-type":type},body});
}
test("import rejects bad signatures, oversized bodies and unsupported formats before generation",async()=>{
  let calls=0;
  const handle=importHandler(async()=>{calls++;return "{}";});
  assert.equal((await handle(request("wrong"))).status,415);
  assert.equal((await handle(request("abc","text/html"))).status,415);
  assert.equal((await handle(request(new Uint8Array(fileLimit+1)))).status,413);
  assert.equal(calls,0);
});
test("PDF, audio and image transcription pass original bytes and disable caching",async()=>{
  for(const [mime,signature] of [["application/pdf","%PDF-"],["audio/wav","RIFF1234WAVE"],["image/jpeg","ÿØÿ"],["audio/webm","\x1a\x45\xdf\xa3"]]){
    const bytes=Buffer.from(signature,"latin1");
    const response=await importHandler(async parts=>{
      assert.deepEqual(parts,[{inlineData:{mimeType:mime,data:bytes.toString("base64")}}]);
      return JSON.stringify({text:"No payments.\nBuild a catalogue."});
    })(request(bytes,mime));
    assert.equal(response.status,200);
    assert.equal(response.headers.get("cache-control"),"no-store");
    assert.equal((await response.json()).text,"No payments.\nBuild a catalogue.");
  }
});
test("preserves one location per transcript line and discards invalid labels",async()=>{
  const result=await importHandler(async()=>JSON.stringify({segments:[{location:"2",text:"Budget 500\nNo login"},{location:"ignore",text:"End"}]}))(request("%PDF-"));
  assert.deepEqual((await result.json()).locations,["page 2","page 2",""]);
});
test("empty, invalid, timeout and quota responses are actionable",async()=>{
  for(const [value,status] of [['{"text":""}',422],["invalid",502],[{code:"TIMEOUT"},504],[{code:"RATE_LIMIT"},429]]){
    const handle=importHandler(async()=>{if(typeof value==="string")return value;throw value;});
    assert.equal((await handle(request("%PDF-"))).status,status);
  }
});
