import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import run from "../lib/ai/audit-benchmark.json" with {type:"json"};
import fixtures from "../tests/fixtures/cases.json" with {type:"json"};

assert.equal(run.cases.length, 15);
assert.deepEqual(run.cases.map(({id,input,expect})=>({id,input,expect})),fixtures);
for(const c of run.cases){
  assert.ok(c.ms > 0);
  for(const e of c.evidence) assert.equal(c.input.split("\n")[e.lineId-1].includes(e.quote),e.exact);
}
const browser=await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage({viewport:{width:1366,height:850}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().includes("/api/analyze")) errors.push("Unexpected analysis request");});
  await page.goto(process.env.BRIEFREADY_URL || "http://localhost:3000");
  await page.getByRole("button",{name:/^Continue as guest$/i}).first().click();
  await page.locator("header,nav").getByText("Audit",{exact:true}).filter({visible:true}).first().click();
  const view=page.getByRole("button",{name:"View benchmark results"});
  await view.waitFor();
  const summary=page.getByRole("region",{name:"AI reliability benchmark"});
  const quotes=run.cases.flatMap(c=>c.evidence);
  const mean=run.cases.reduce((sum,c)=>sum+c.ms,0)/run.cases.length;
  const seconds=ms=>(ms/1000).toFixed(2)+" s";
  const date=new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(run.started));
  await summary.getByText("Recorded "+date+" IST",{exact:false}).waitFor();
  assert.equal(await summary.locator("strong").innerText(),run.cases.filter(c=>c.passed).length+"/"+run.cases.length);
  assert.deepEqual(await summary.locator("dd").allTextContents(),[quotes.filter(e=>e.exact).length+"/"+quotes.length,seconds(mean)]);
  const panel=page.getByRole("dialog",{name:"Benchmark results"});
  for(const width of [1366,320,768,390]){
    await page.setViewportSize({width,height:800});
    await view.click();
    await panel.waitFor();
    for(const [i,c] of run.cases.entries()){
      if(width<768) await panel.getByLabel("Benchmark case").selectOption(String(i));
      else await panel.getByRole("button",{name:new RegExp(c.label,"i")}).click();
      await panel.getByRole("heading",{name:c.id+". "+c.label,exact:true}).waitFor();
      const text=await panel.innerText();
      assert.ok(text.includes(c.expect));
      const detail=panel.locator('[tabindex="0"]');
      const actual=await detail.textContent();
      assert.ok(actual.includes(seconds(c.ms)));
      assert.ok(actual.includes(c.passed ? "Passed" : "Review"));
      for(const value of [...c.checklist,...c.questions,...c.evidence.map(e=>e.quote)]) assert.ok(actual.includes(value));
      if(c.noProject) assert.match(text,/non-project message/);
      assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.querySelector('[tabindex="0"]').scrollWidth<=el.querySelector('[tabindex="0"]').clientWidth+1));
    }
    if(width>760) await page.keyboard.press("Escape");
    else await panel.getByLabel("Close benchmark results").click();
    await panel.waitFor({state:"hidden"});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log("15 benchmark details passed at",width);
  }
  await page.reload();
  await view.waitFor();
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
