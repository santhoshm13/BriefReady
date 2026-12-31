import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {benchmark} from "../lib/ai/benchmark.ts";
import {integratedReview} from "../lib/workspace/integrated.ts";

const browser=await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on("pageerror",err=>{errors.push(err.message);console.error(err.message);});
  page.setDefaultTimeout(7500);
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  const saved=[];
  let invitation;
  const link="12345678-1000-4000-8000-123456789012";
  const user={id:"00000000-0000-4000-8000-000000000001",email:"tester@example.invalid",aud:"authenticated",role:"authenticated"};
  await page.route("https://*.supabase.co/**",async route=>{
    const req=route.request(),url=new URL(req.url()),q=url.searchParams;
    if(req.method()==="OPTIONS")return route.fulfill({status:204});
    if(url.pathname.endsWith("/token"))return route.fulfill({json:{user,access_token:"fixture",refresh_token:"mock",expires_in:3600,token_type:"bearer"}});
    if(url.pathname.endsWith("/user"))return route.fulfill({json:user});
    if(url.pathname.endsWith("/logout"))return route.fulfill({status:204});
    if(url.pathname.endsWith("/signup")){
      const body=req.postDataJSON();assert.equal(body.data.display_name,"Aarav");
      assert.equal(q.has("redirect_to"),false);
      return route.fulfill({json:{user,access_token:"fixture",refresh_token:"mock",expires_in:3600,token_type:"bearer"}});
    }
    if(url.pathname.endsWith("/briefready_reviews")){
      if(req.method()==="POST"){
        invitation={...req.postDataJSON(),id:link,expires_at:new Date(Date.now()+100000).toISOString()};
        return route.fulfill({status:201});
      }
      return route.fulfill({json:invitation?[invitation]:[]});
    }
    if(url.pathname.endsWith("/briefready_link")){
      const body=req.postDataJSON();assert.equal(body.link,link);
      if(body.answer){
        invitation.response=body.answer;invitation.answered_at=new Date().toISOString();
        return route.fulfill({json:true});
      }
      return route.fulfill({json:invitation.brief});
    }
    assert.match(url.pathname,/briefready_(versions|projects)$/);
    if(req.method()==="POST"){
      const row=req.postDataJSON();
      assert.equal(row.revision,saved.filter(r=>r.project_id===row.project_id).length+1);
      saved.unshift({...row,saved_at:new Date().toISOString()});
      return route.fulfill({status:201});
    }
    const filtered=saved.filter(r=>["project_id","revision"].every(k=>!q.has(k)||q.get(k)==="eq."+r[k]));
    if(q.get("select")==="snapshot")return route.fulfill({json:{snapshot:filtered[0].snapshot}});
    return route.fulfill({json:filtered.filter((r,i)=>!url.pathname.endsWith("projects")||filtered.findIndex(a=>a.project_id===r.project_id)===i)});
  });
  const c=benchmark.cases[14];
  await page.route("**/api/analyze",r=>r.fulfill({json:integratedReview({source:c.input,findings:c.findings,blockedClaims:[]})}));
  await page.goto(process.env.BRIEFREADY_URL||"http://localhost:3000");
  await click("Sign in");await click("Create account");
  await page.getByLabel("Display name").fill("Aarav");
  await page.getByLabel("Email address",{exact:true}).fill(user.email);
  await page.getByLabel("Password",{exact:true}).fill("test-fixture-only");
  await click("Create account");
  await page.getByRole("heading",{name:"Saved projects"}).waitFor();
  await click("Close projects");
  await click("Freelancer menu");
  page.once("dialog",d=>d.accept());
  await click("Sign out");
  const signIn=()=>page.getByRole("dialog").getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByLabel("Client message").fill(c.input);
  await click("Analyze Message");await click("Brief");
  const downloading=page.waitForEvent("download",{timeout:40000});
  await click("Export PDF");
  const download=await downloading;
  await download.saveAs(".next/brief-test.pdf");
  const pdf=readFileSync(".next/brief-test.pdf");
  assert.equal(pdf.subarray(0,5).toString(),"%PDF-");assert.ok(pdf.length>5000);
  console.log("PDF downloaded");
  await click("Sign in");
  await page.getByLabel("Email address",{exact:true}).fill(user.email);
  await page.getByLabel("Password",{exact:true}).fill("test-fixture-only");
  await signIn();
  const title=page.getByLabel("Project Title");
  await title.fill("Portfolio");
  await click("Save Project");await page.getByText("Saved Portfolio · Version 1").waitFor();
  await click("Close projects");await click("Add Item");
  await page.locator("#answer").fill("Print brochure");await click("Confirm Detail");
  await click("Projects");await click("Save New Version");await page.getByText("Saved Portfolio · Version 2").waitFor();
  await click("Close projects");await click("Projects");await click("History");
  await page.getByText(/Compare Revisions & Detect/).click();
  await click("Compare Revisions");await page.getByText("Potential Additional Scope").waitFor();
  assert.match(await page.getByLabel("Scope change message").inputValue(),/Print brochure/);
  await page.getByRole("button",{name:"All Projects"}).click();
  await title.fill("Second project");await click("Save as New Project");
  await page.getByText("Saved Second project · Version 1").waitFor();
  await page.locator("dialog[open] div:has(> div > button:text-is(\"Open\"))").filter({hasText:"Portfolio"}).getByText("History").click();
  await page.locator("dialog[open] div:has(> div > button:text-is(\"Open\"))").filter({hasText:"v1"}).waitFor();
  assert.ok(await page.evaluate(()=>document.querySelector("dialog[open]").scrollWidth<=document.querySelector("dialog[open]").clientWidth+1));
  page.once("dialog",d=>d.accept());
  await page.locator("dialog[open] div:has(> div > button:text-is(\"Open\"))").filter({hasText:"v1"}).getByText("Open").click();
  await click("Brief");assert.doesNotMatch(await page.locator("main").innerText(),/Print brochure/);
  await page.reload();await click("Projects");await click("Save New Version");
  await page.getByText("Saved Portfolio · Version 3").waitFor();
  assert.match(saved[2].snapshot.result.brief,/Print brochure/);
  assert.doesNotMatch(saved[0].snapshot.result.brief,/Print brochure/);
  assert.equal(saved.length,4);
  page.once("dialog",d=>d.accept());
  await page.locator("dialog[open] div:has(> div > button:text-is(\"Open\"))").filter({hasText:"Portfolio"}).getByText("Share").click();
  const url=await page.getByLabel("Client link").inputValue();
  assert.ok(!("source" in invitation.brief));
  await page.goto(url);await page.getByRole("heading",{name:/Portfolio/}).waitFor();
  await click("Submit Confirmation");
  for(const item of await page.getByRole("checkbox").all())await item.check();
  await page.getByLabel("Approve listed scope").check();
  page.once("dialog",d=>d.accept());await click("Submit Confirmation");
  await page.getByText(/Response recorded/).waitFor();
  assert.equal(invitation.response.decision,"approve");
  await page.goto(process.env.BRIEFREADY_URL||"http://localhost:3000");
  await click("Projects");await click("Client Reviews");
  await page.getByText(/^Approved$/).waitFor();
  page.once("dialog",d=>d.accept());await click("Close projects");await click("Freelancer menu");await click("Sign out");await page.getByRole("button",{name:"Sign in",exact:true}).waitFor();
  await click("Sign in");
  assert.equal(await page.getByText(/Forgot password|Resend confirmation/).count(),0);
  assert.deepEqual(errors,[]);
  console.log("Simulated instant signup, sign-in, two projects, restore, reload, immutable versions and sign-out passed.");
}finally{await browser.close();}
