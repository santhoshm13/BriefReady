import {chromium} from "playwright-core";
import {zipSync,strToU8} from "fflate";
import assert from "node:assert/strict";
import {benchmark} from "../lib/ai/benchmark.ts";
import {integratedReview} from "../lib/workspace/integrated.ts";
const browser=await chromium.launch({channel:"chrome",args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
try {
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const text=page.getByLabel("Client message");
  const upload=(name,buffer)=>page.locator('input[type=file]').setInputFiles({name,mimeType:"application/octet-stream",buffer});
  await page.goto(process.env.BRIEFREADY_URL||"http://127.0.0.1:3210");
  await click("Upload file");
  await upload("bad.exe",Buffer.from("no"));
  await page.getByText(/Unsupported file/).waitFor();
  await upload("project.txt",Buffer.from("Build a website."));
  await click("Read document");await click("Use text");
  assert.equal(await text.inputValue(),"Build a website.");
  await click("Upload file");
  const xml='<w:document xmlns:w="urn:test"><w:body><w:p><w:r><w:t>No payments.</w:t></w:r></w:p></w:body></w:document>';
  await upload("brief.docx",Buffer.from(zipSync({"word/document.xml":strToU8(xml)})));
  await click("Read document");await click("Append to request");
  assert.equal(await text.inputValue(),"Build a website.\nNo payments.");
  let calls=0;
  await page.route("**/api/transcribe",r=>{
    calls++;
    return r.fulfill(calls===1?{status:429,json:{error:"Retry later"}}:{json:{text:"Add a gallery."}});
  });
  await click("Upload file");await upload("photo.png",Buffer.from("image"));
  assert.equal(calls,0);
  await click("Transcribe with Gemini");await page.getByText("Retry later").waitFor();
  await click("Transcribe with Gemini");await page.locator("#transcript").fill("Include a gallery.");
  await click("Append to request");
  assert.match(await text.inputValue(),/Include a gallery/);
  await click("Record voice");await page.getByText(/Stop recording/).waitFor();
  await page.waitForTimeout(700);await page.getByText(/Stop recording/).click();
  await page.getByText(/Voice note\./).waitFor();
  await click("Transcribe with Gemini");await page.locator("#transcript").waitFor();
  await click("Close import");
  assert.equal(calls,3);
  await page.getByLabel("Analysis mode").selectOption("local");
  await click("Analyze request");await click("Draft brief");
  await click("Add requirement");await page.locator("#answer").fill("Search filters");await click("Confirm detail");
  await page.getByRole("button",{name:/Edit task Search filters/}).click();
  await page.locator("#answer").fill("Product filters");await click("Confirm detail");
  await page.locator(".briefPreview summary").click();
  assert.match(await page.locator(".briefPreview pre").innerText(),/Product filters/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();await click("Draft brief");
  await page.getByRole("button",{name:/Remove task Product filters/}).click();
  await click("Undo last change");
  await page.getByRole("button",{name:/Edit task Product filters/}).waitFor();
  await page.route("**/api/analyze",route=>{
    const c=benchmark.cases.find(c=>c.input===route.request().postDataJSON().text);
    assert.ok(c);
    return route.fulfill(c.id===14?{status:422,json:{error:{code:"NO_PROJECT"}}}:
      {json:integratedReview({source:c.input,findings:c.findings,blockedClaims:[]})});
  });
  await click("Audit");await page.locator(".benchmark > summary").click();
  await page.clock.install();
  await click("Run live benchmark");
  for(let i=1;i<=15;i++){
    await page.getByText(new RegExp("^"+i+"/15 attempted")).waitFor();
    await page.clock.fastForward(5500);
  }
  await page.getByText(/15\/15 attempted · Finished/).waitFor();
  console.log(await page.locator(".liveBench").innerText());
  assert.deepEqual(errors,[]);
  console.log("Import, voice capture, manual edits, recovery and benchmark passed.");
} finally {await browser.close();}
