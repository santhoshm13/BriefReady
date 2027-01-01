import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { bakeryCandidates, bakeryRequest } from "../tests/fixtures/bakery.ts";
import { reconcile } from "../lib/analysis/local.ts";
import { integratedReview } from "../lib/workspace/integrated.ts";
import { validateMatches } from "../lib/workspace/reply.ts";

const url = process.env.BRIEFREADY_URL || "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let calls = 0;
    await page.route("**/api/analyze", (route) => {
      calls++;
      if (calls === 1)
        return route.fulfill({ status: 503, json: { error: { message: "Temporary outage" } } });
      return route.fulfill({
        json: integratedReview(reconcile(bakeryRequest.text, bakeryCandidates)),
      });
    });
    const click = (name) => page.getByRole("button", { name, exact: true }).first().click();
    const input = page.getByLabel("Client message");
    await page.goto(url, { timeout: 30000 });
    const tab = name => page.locator("header,nav").getByText(name,{exact:true}).filter({visible:true}).first().click();
    await page.getByRole("button",{name:/^(Continue as )?Guest$/i}).first().click();
    await input.waitFor();
    const analyze = page.getByRole("button",{name:"Analyze request",exact:true});
    assert.ok(await analyze.isDisabled());
    await input.fill("x".repeat(5001));
    assert.ok(await analyze.isDisabled());
    assert.equal(calls,0);
    await input.fill(bakeryRequest.text);
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route("**/api/analyze", async route => {
      await paused;
      await route.abort().catch(()=>{});
    }, {times:1});
    await click("Analyze request");
    await page.getByRole("button",{name:/^Cancel \(/}).click();
    release();
    await page.getByText(/Analysis cancelled/).waitFor();
    assert.equal(await input.inputValue(), bakeryRequest.text);
    await click("Analyze request");
    await page.getByText("Temporary outage").waitFor();
    assert.equal(await input.inputValue(), bakeryRequest.text);
    await click("Analyze request");
    await page.locator('[data-finding-id="pay"] button').click();
    assert.equal(await page.locator("mark").textContent(),"No online payments yet");
    await click("Clear highlight");
    await page.locator('[data-finding-id="method"]').getByRole("button",{name:/Resolve/}).click();
    await page.locator("#answer").fill("Pickup only");
    await click("Confirm detail");
    await page.getByText(/Pickup only/).first().waitFor();
    await page.reload();
    await page.getByText(/Pickup only/).first().waitFor();
    await tab("Brief");
    const brief=page.locator("main pre");
    assert.match(await brief.innerText(),/Pickup only/);
    await tab("Questions");
    await click("Edit question 1");
    const label="Which option do you prefer?";
    await page.getByLabel("Question 1 text").fill(label);
    await click("Save");
    await tab("Workspace");
    let replies = 0;
    await page.route("**/api/reply", route => {
      const {reply,targets} = route.request().postDataJSON();
      assert.equal(targets[0].label,label);
      if (++replies === 1) return route.fulfill({status:503,json:{error:{message:"Retry reply"}}});
      const suggestions = validateMatches(reply,targets,[
        {id:"budget",quote:"₹25,000",kind:"answer"},
        {id:"content",quote:"We supply photos",kind:"answer"},
        {id:"pay",quote:"Add online payments",kind:"answer"},
      ]);
      return route.fulfill({json:{suggestions}});
    });
    await click("Review client reply");
    const replyText = "₹25,000. We supply photos. Add online payments.";
    await page.locator("#reply").fill(replyText);
    await click("Match answers");
    await page.getByText("Retry reply").waitFor();
    assert.equal(await page.locator("#reply").inputValue(),replyText);
    await click("Match answers");
    await click("Approve");
    await click("Reject");
    await click("Close reply");
    await tab("Brief");
    assert.match(await brief.innerText(),/25,000/);
    await tab("Workspace");
    await click("Clear draft");
    await page.getByRole("alertdialog").getByRole("button",{name:"Clear draft"}).click();
    await input.waitFor();
    await page.reload();
    await input.waitFor();
    assert.equal(await input.inputValue(),"");
    await page.evaluate(() => localStorage.setItem("briefready.draft.v1",
      JSON.stringify({text:"Recover this request",source:"",result:{findings:null}})));
    await page.reload();
    await page.getByText(/Recovered your message/).waitFor();
    assert.equal(await input.inputValue(),"Recover this request");
    assert.equal(await page.getByLabel("Analysis mode").count(), 0);
    await input.fill(bakeryRequest.text);
    await click("Analyze request");
    await page.locator('[aria-label="Analysis results"]').waitFor();
    assert.equal(calls, 3);
    await page.reload();
    await page.locator('[aria-label="Analysis results"]').waitFor();
    if (width === 320) {
      await tab("Questions");
      await click("Edit question 1");
      await page.getByLabel("Question 1 text").fill(label);
      await click("Save");
      await tab("Workspace");
      await click("Edit request");
      await click("Analyze request");
      const prompt=page.getByRole("alertdialog");
      await prompt.waitFor();
      await prompt.getByRole("button",{name:"Cancel",exact:true}).click();
      await click("Cancel and return to review");
      await tab("Questions");
      await page.getByText("1. "+label,{exact:true}).first().waitFor();
      assert.equal(calls,3);
    }
    assert.deepEqual(errors, []);
    console.log("Workspace journey passed at", width, "px");
    await page.close();
  }
} finally {
  await browser.close();
}
