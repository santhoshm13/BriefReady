import {chromium} from "playwright-core";
import {zipSync,strToU8} from "fflate";
import { localReview } from "../lib/analysis/local.ts";
import { integratedReview } from "../lib/workspace/integrated.ts";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome",args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
try {
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const click=name=>["Brief","Audit"].includes(name)
    ? page.locator("header,nav").getByText(name,{exact:true}).filter({visible:true}).first().click()
    : page.getByRole("button",{name,exact:true}).first().click();
  const text=page.getByLabel("Client message");
  const upload=(name,buffer)=>page.locator('input[type=file]').setInputFiles({name,mimeType:"application/octet-stream",buffer});
  await page.goto(process.env.BRIEFREADY_URL||"http://localhost:3000");
  await click("Guest");
  await click("Upload file");
  await upload("bad.exe",Buffer.from("no"));
  await page.getByText(/Unsupported file/).waitFor();
  await upload("project.txt",Buffer.from("Build a website."));
  await click("Read document");await click("Use text");
  assert.equal(await text.inputValue(),"Build a website.");
  await click("Upload file");
  const xml='<w:document xmlns:w="urn:test"><w:body><w:p><w:r><w:t>No payments.</w:t></w:r></w:p></w:body></w:document>';
  await upload("brief.docx",Buffer.from(zipSync({"word/document.xml":strToU8(xml)})));
  await click("Read document");await click("Append");
  assert.equal(await text.inputValue(),"Build a website.\nNo payments.");
  let calls=0;
  await page.route("**/api/transcribe",r=>{
    calls++;
    return r.fulfill(calls===1?{status:429,json:{error:"Retry later"}}:{json:{text:"Add a gallery."}});
  });
  await click("Upload file");await upload("photo.png",Buffer.from("image"));
  assert.equal(calls,0);
  await click("Transcribe with AI");await page.getByText("Retry later").waitFor();
  await click("Transcribe with AI");await page.getByLabel("Imported text preview").fill("Include a gallery.");
  await click("Append");
  assert.match(await text.inputValue(),/Include a gallery/);
  await click("Record voice");await page.getByText(/Stop recording/).waitFor();
  await page.waitForTimeout(700);await page.getByText(/Stop recording/).click();
  await page.getByText(/Voice note\./).waitFor();
  await click("Transcribe with AI");await page.getByLabel("Imported text preview").waitFor();
  await click("Close import");
  assert.equal(calls,3);
  assert.equal(await page.getByLabel("Analysis mode").count(), 0);
  await page.route("**/api/analyze", (route) => {
    const { text } = route.request().postDataJSON();
    return route.fulfill({ json: integratedReview(localReview(text)) });
  });
  await click("Analyze request");await click("Brief");
  await click("Add requirement");await page.locator("#answer").fill("Search filters");await click("Confirm detail");
  await page.getByRole("button",{name:/Edit task Search filters/}).click();
  await page.locator("#answer").fill("Product filters");await click("Confirm detail");

  assert.match(await page.locator("main pre").innerText(),/Product filters/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();await click("Brief");
  await page.getByRole("button",{name:/Remove task Product filters/}).click();
  await click("Undo last change");
  await page.getByRole("button",{name:/Edit task Product filters/}).waitFor();
  await click("Audit");
  assert.equal(await page.getByText(/Run live benchmark/i).count(),0);
  assert.deepEqual(errors,[]);
  console.log("Import, voice capture, manual edits, recovery and insights passed.");
} finally {await browser.close();}
