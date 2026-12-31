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
    await click("Audit");
    await page.locator(".benchmark > summary").click();
    assert.equal(await page.locator(".benchmark li").count(),15);
    await click("Review");
    await click("Analyze request");
    await page.locator(".request [role=alert]").waitFor();
    assert.equal(calls, 0);
    await input.fill("x".repeat(5001));
    assert.ok(await page.getByRole("button", { name: "Analyze request" }).isDisabled());
    await click("Clear");
    await click("Bakery site");
    await input.fill(bakeryRequest.text);
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route("**/api/analyze", async route => {
      await paused;
      await route.abort().catch(()=>{});
    }, {times:1});
    await click("Analyze request");
    await click("Cancel analysis");
    release();
    await page.getByText(/Analysis cancelled/).waitFor();
    assert.equal(await input.inputValue(), bakeryRequest.text);
    await click("Analyze request");
    await page.getByText("Temporary outage").waitFor();
    assert.equal(await input.inputValue(), bakeryRequest.text);
    await click("Analyze request");
    await click("View verification audit 1 blocked");
    await page.locator(".filter2").click();
    assert.equal(await page.locator(".auditRow").count(),1);
    assert.match(await page.locator(".blockReason").innerText(), /page count/i);
    await page.locator(".auditRow .quote").click();
    assert.equal(await page.locator("mark").textContent(),"bakery website");
    await page.locator(".filter1").click();
    assert.equal(await page.locator(".auditRow").count(),4);
    await click("Clear highlight");
    assert.equal(await page.locator("mark").count(),0);
    await page.getByLabel("Audit topic").selectOption("features");
    await page.getByLabel("Search audit").fill("payments");
    assert.equal(await page.locator(".auditRow").count(),1);
    await page.getByLabel("Search audit").fill("unknown claim");
    await page.getByText("No findings match these filters.").waitFor();
    await click("Reset filters");
    assert.equal(await page.locator(".auditRow").count(),5);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await click("Review");
    await page.locator("#group-excluded .quote").click();
    assert.equal(await page.locator("mark").textContent(), "No online payments yet");
    await page.locator(".quoteSteps summary").click();
    await click("Answer How will customers receive orders?");
    await page.locator("#answer").fill("Both");
    await click("Confirm detail");
    const area = page.getByRole("button", { name: "Answer Where should customers be able to receive orders?" });
    await area.waitFor();
    await area.click();
    await page.locator("#answer").fill("Within 5 km");
    await click("Confirm detail");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("button", { name: /Edit Fulfilment method.*Both/ }).click();
    await page.locator("#answer").fill("Pickup only");
    await click("Confirm detail");
    await click("Undo last change");
    await page.locator(".finding strong").filter({hasText:"Within 5 km"}).waitFor();
    await page.getByRole("button", { name: /Edit Fulfilment method.*Both/ }).click();
    await page.locator("#answer").fill("Pickup only");
    await click("Confirm detail");
    assert.doesNotMatch(await page.locator(".review").innerText(),/Within 5 km/);
    await area.waitFor({state:"detached"});
    await click("Resolve Timeline");
    await click("Doesn’t apply");
    await page.reload();
    await page.locator(".finding strong").filter({hasText:"Pickup only"}).waitFor();
    await click("Draft brief");
    assert.doesNotMatch((await page.locator(".task").allTextContents()).join(" "), /online payments|5 pages/i);
    await page.getByRole("heading", { name: "Outside current scope" }).waitFor();
    await page.getByLabel("Brief format").selectOption("md");
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }),
    );
    await click("Copy brief & checklist");
    assert.match(await page.getByLabel("Copy text").inputValue(), /- \[ \] .*Pickup only/);
    await click("Close");
    await click("Questions");
    let replies = 0;
    await page.route("**/api/reply", route => {
      const {reply,targets} = route.request().postDataJSON();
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
    let resume;
    const waiting = new Promise(resolve=>{resume=resolve;});
    await page.route("**/api/reply",async route=>{
      await waiting;
      await route.abort().catch(()=>{});
    },{times:1});
    await click("Match answers");
    await click("Cancel matching");
    resume();
    assert.equal(await page.locator("#reply").inputValue(),replyText);
    await click("Match answers");
    await page.getByText("Retry reply").waitFor();
    assert.equal(await page.locator("#reply").inputValue(),replyText);
    await click("Match answers");
    await page.locator(".replyRow").first().waitFor();
    assert.equal(await page.locator(".replyRow .primary").count(),2);
    await page.locator(".replyRow").nth(1).getByText("Reject").click();
    await click("Approve");
    await page.getByText("Approved",{exact:true}).waitFor();
    assert.ok(await page.locator("dialog.reply").evaluate(el => el.scrollWidth <= el.clientWidth));
    await click("Done");
    await page.reload();
    await page.locator(".finding strong").filter({hasText:"₹25,000"}).waitFor();
    await click("Audit");
    await page.locator(".decisionLog summary").filter({hasText:"Current decisions"}).click();
    assert.match(await page.locator(".decisionLog").filter({hasText:"Current decisions"}).innerText(),/₹25,000/);
    assert.doesNotMatch(await page.locator(".decisionLog").filter({hasText:"Current decisions"}).innerText(),/We supply photos/);
    await click("Questions");
    assert.match(await page.locator(".review").innerText(), /Who will supply/);
    assert.doesNotMatch(await page.locator(".review").innerText(), /What budget/);
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }),
    );
    await page.getByLabel("Question format").selectOption("email");
    await click("Copy questions");
    assert.match(await page.getByLabel("Copy text").inputValue(), /^Subject:/);
    await click("Close");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click("Edit request");
    page.once("dialog", (d) => d.dismiss());
    await click("Analyze request");
    assert.equal(calls, 2);
    await click("Cancel and return to review");
    await click("Review");
    await page.locator("summary").filter({ hasText: "Dismissed" }).click();
    await click("Restore");
    await page.getByRole("button", { name: "Resolve Timeline" }).waitFor();
    page.once("dialog", (d) => d.accept());
    await click("New brief");
    await input.waitFor();
    await page.reload();
    await page.locator("textarea[aria-label='Client message']:enabled").waitFor();
    assert.equal(await input.inputValue(), "");
    await page.evaluate(() => localStorage.setItem("briefready.draft.v1",
      JSON.stringify({text:"Recover this request",source:"",result:{findings:null}})));
    await page.reload();
    await page.getByText(/Recovered your message/).waitFor();
    assert.equal(await input.inputValue(),"Recover this request");
    await page.getByLabel("Analysis mode").selectOption("local");
    await input.fill(bakeryRequest.text);
    await click("Analyze request");
    await page.locator(".request .hint").filter({hasText:"Local review · limited coverage"}).waitFor();
    await page.locator(".coverage").waitFor();
    assert.equal(calls,2);
    await page.reload();
    await page.locator(".coverage").waitFor();
    assert.doesNotMatch(await page.locator(".coverage").innerText(),/Ready to quote/);
    assert.deepEqual(errors, []);
    console.log("Workspace journey passed at", width, "px");
    await page.close();
  }
} finally {
  await browser.close();
}
