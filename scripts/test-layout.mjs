import { localReview } from "../lib/analysis/local.ts";
import { integratedReview } from "../lib/workspace/integrated.ts";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(process.env.BRIEFREADY_URL || "http://localhost:3000");
  for (const width of [320,390,768,1366]) {
    await page.setViewportSize({width,height:844});
    await page.getByRole("button", {name:/^sign in$/i}).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), "Landing overflow at "+width);
  }
  await page.getByRole("button", {name: /^Continue as guest$/i}).first().click();
  const input = page.getByLabel("Client message");
  await input.fill("Temporary draft");
  await page.getByRole("button", {name: "Clear draft"}).click();
  await page.getByRole("alertdialog").getByRole("button", {name: "Clear draft"}).click();
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Client message"]')?.value === "");
  assert.ok((await input.boundingBox()).y < (await page.getByText("Your review starts here").boundingBox()).y);
  await input.fill(
    "I need a website with a home page, contact form and photo gallery. No payments. Budget is $800.",
  );
  assert.equal(await page.getByLabel("Analysis mode").count(), 0);
  await page.route("**/api/analyze", (route) => {
    const { text } = route.request().postDataJSON();
    return route.fulfill({ json: integratedReview(localReview(text)) });
  });
  await page.getByText("Analyze request", { exact: true }).click();
  await page.getByText("Edit request", { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const tab of ["Workspace", "Brief", "Questions", "Audit"]) {
      const trigger = page.locator("header,nav").getByText(tab, { exact: true }).filter({visible:true});
      await trigger.click();
      const content = {
        Workspace: '[aria-label="Analysis results"]',
        Brief: '[data-slot="brief-view"]',
        Questions: 'h2:text-is("Client questions")',
        Audit: 'text=Verification audit log',
      };
      await page.locator(content[tab]).waitFor();
      await page.evaluate(() => document.fonts.ready);
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll("main button,main h1,main select,main textarea,main input")]
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => el.textContent.slice(0, 30)),
      );
      assert.deepEqual(clipped, [], tab + " controls outside viewport at " + width + "px");
    }
    console.log("All workspace views passed at", width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
