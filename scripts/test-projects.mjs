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
  page.setDefaultTimeout(12000);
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
      assert.equal(q.get("redirect_to"),new URL(page.url()).origin);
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
    if(req.method()==="DELETE"){
      assert.equal(q.get("owner_id"),"eq."+user.id);
      assert.ok(q.has("project_id"));
      for(const row of filtered) saved.splice(saved.indexOf(row),1);
      return route.fulfill({status:204,headers:{"content-range":"*/"+filtered.length,"access-control-expose-headers":"content-range"}});
    }
    if(q.get("select")==="snapshot")return route.fulfill({json:{snapshot:filtered[0].snapshot}});
    return route.fulfill({json:filtered.filter((r,i)=>!url.pathname.endsWith("projects")||filtered.findIndex(a=>a.project_id===r.project_id)===i)});
  });
  const c=benchmark.cases[0];
  await page.route("**/api/analyze",r=>r.fulfill({json:integratedReview({source:c.input,findings:c.findings,blockedClaims:[]})}));
  await page.goto(process.env.BRIEFREADY_URL||"http://localhost:3000");
  await click("Sign In");await click("Create account");
  await page.getByLabel("Display name").fill("Aarav");
  await page.getByLabel("Email",{exact:true}).fill(user.email);
  await page.getByLabel("Password",{exact:true}).fill("test-fixture-only");
  await click("Create account");
  const tab = name => page.locator('header,nav').getByText(name,{exact:true}).filter({visible:true}).first().click();
  await page.getByLabel("Client message").fill(c.input);
  await click("Analyze request");
  await page.getByText("Edit request",{exact:true}).waitFor();
  await tab("Brief");
  const downloading=page.waitForEvent("download",{timeout:40000});
  await click("Download PDF");
  const download=await downloading;
  await download.saveAs(".next/brief-test.pdf");
  const pdf=readFileSync(".next/brief-test.pdf");
  assert.equal(pdf.subarray(0,5).toString(),"%PDF-");assert.ok(pdf.length>5000);
  console.log("PDF downloaded");
  const create = async name => {
    await click("Save project");
    await page.getByPlaceholder("New project name").fill(name);
    await click("Create project");
    await page.getByRole("article").filter({hasText:name}).waitFor();
  };
  await tab("Projects");
  await create("Portfolio");
  await tab("Questions");
  await click("Edit question 1");
  const edited="Which design should we use?";
  await page.getByLabel("Question 1 text").fill(edited);
  await click("Save");
  await tab("Projects");
  await create("Second project");
  await click("Save version");
  await page.getByRole("radio",{name:/Portfolio/}).check();
  await click("Save as version 2");
  const project=page.getByRole("article").filter({hasText:"Portfolio"});
  await project.getByText("v2",{exact:true}).waitFor();
  assert.equal(saved.length,3);
  assert.equal(saved[0].project_id,saved[2].project_id);
  assert.notEqual(saved[0].project_id,saved[1].project_id);
  await project.getByText("History").click();
  await page.getByText("Revision Timeline",{exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Save project"}).count(),0);
  await click("Compare versions");
  await page.getByLabel(/Version B/).first().waitFor();
  await page.getByRole("button",{name:"Open",exact:true}).last().click();
  await click("Open version");
  await page.getByText("Edit request",{exact:true}).waitFor();
  await tab("Questions");
  await page.getByLabel("Edit question 1",{exact:true}).waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(),/Which design should we use/);
  await tab("Projects");
  await project.waitFor();
  assert.equal(await project.getByText("Readiness Gate").count(),0,"v1 readiness must not appear on the v2 card");
  await project.getByText("History").click();
  await page.locator("li").filter({hasText:"v1"}).getByText("Active",{exact:true}).waitFor();
  await click("← All projects");
  await project.getByRole("button",{name:"Open",exact:true}).click();
  await click("Open version");
  await page.getByText("Edit request",{exact:true}).waitFor();
  await tab("Questions");
  await page.getByText("1. "+edited,{exact:true}).first().waitFor();
  await page.reload();
  await page.getByText("1. "+edited,{exact:true}).first().waitFor();
  await page.goBack();
  await page.getByText("Edit request",{exact:true}).waitFor();
  console.log("Two projects, version selection, isolated edits, reload and Back passed");
  await tab("Projects");
  page.once("dialog",d=>d.accept());
  await project.getByText("Share").click();
  const url=await page.getByLabel("Client link").inputValue();
  assert.equal(invitation.brief.questions[0],edited);
  assert.ok(!("source" in invitation.brief));
  await page.goto(url);
  await page.getByLabel("Approve the listed work").check();
  for(const item of await page.getByRole("checkbox").all())await item.check();
  page.once("dialog",d=>d.accept());
  await click("Send response");
  await page.getByText(/Reply recorded/).waitFor();
  assert.equal(invitation.response.decision,"approve");
  await page.goto(process.env.BRIEFREADY_URL||"http://localhost:3000");
  await click("Open Workspace");
  await tab("Projects");await click("Client reviews");
  await page.getByText(/^Scope approved$/).waitFor();
  await click("Back to Projects");
  await project.getByText("History").click();
  const confirm = name=>page.getByRole("alertdialog").getByRole("button",{name,exact:true}).click();
  await click("Delete version");
  await confirm("Cancel");
  assert.equal(saved.length,3);
  await click("Delete version");
  await confirm("Delete version");
  await page.getByText("v2",{exact:true}).waitFor({state:"detached"});
  assert.equal(saved.length,2);
  assert.equal(await page.locator("li").getByText("Active",{exact:true}).count(),0);
  await click("← All projects");
  await project.getByText("v1",{exact:true}).waitFor();
  await project.getByText("Delete project").click();
  await confirm("Delete project");
  await project.waitFor({state:"detached"});
  assert.deepEqual(saved.map(r=>r.title),["Second project"]);
  await tab("Questions");
  await page.getByText("1. "+edited,{exact:true}).first().waitFor();
  console.log("Deletion cancelled, active revision removed, sibling preserved and browser draft retained");
  await click("Freelancer menu");
  await click("Sign out");
  await click("Sign In");
  await page.getByLabel("Email",{exact:true}).fill(user.email);
  await page.getByLabel("Password",{exact:true}).fill("test-fixture-only");
  await page.getByRole("dialog").getByRole("button",{name:"Sign In",exact:true}).click();
  await page.getByLabel("Client message").waitFor();
  let release;
  const paused=new Promise(resolve=>{release=resolve});
  await page.route("**/api/analyze",async r=>{await paused;await r.fallback();},{times:1});
  await page.getByLabel("Client message").fill(c.input);
  await click("Analyze request");
  await tab("Projects");
  const open=page.getByRole("button",{name:"Open",exact:true});
  await open.waitFor();
  assert.ok(await open.isDisabled());
  assert.ok(await page.getByRole("button",{name:"Save version",exact:true}).isDisabled());
  const done=page.waitForResponse(r=>r.url().includes("/api/analyze"));
  release();
  await done;
  await page.locator("article").getByRole("button",{name:"Open",exact:true,disabled:false}).waitFor();
  await tab("Workspace");
  await page.getByText("Edit request",{exact:true}).waitFor();
  console.log("Project switching blocked until pending analysis finished");
  assert.deepEqual(errors,[]);
  console.log("Simulated client approval, sign-out and sign-in passed.");
}finally{await browser.close();}
