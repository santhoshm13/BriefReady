import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite();
const a="00000000-1000-4000-8000-100000000001", b="00000000-1000-4000-8000-100000000002";
try{
 await db.exec(`create role authenticated;create role anon;
 create schema auth; create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated;`);
 for(const name of readdirSync("supabase/migrations").filter(f=>f.endsWith(".sql")).sort())
   await db.exec(readFileSync("supabase/migrations/"+name,"utf8"));
 const as=async id=>db.exec("reset role; set role "+(id?"authenticated":"anon")+"; set request.jwt.claim.sub='"+(id||"")+"';");
 await as(a);
 const insert="insert into briefready_versions(project_id,revision,title,snapshot) values ($1,$2,'Test',$3)";
 for(const v of [1,2]) await db.query(insert,[a,v,{text:"hello",source:"hello",result:null}]);
 await assert.rejects(db.query(insert,[a,2,{text:"new",source:"hello",result:null}]));
 assert.equal((await db.query("select revision from briefready_projects")).rows[0].revision,2);
 await assert.rejects(db.query("update briefready_versions set title='changed'"));

 const share=async()=> (await db.query("insert into briefready_reviews(project_id,revision,brief) values ($1,2,$2) returning id",[a,{tasks:["Website"],questions:["Budget?"]}])).rows[0].id;
 const link=await share(),revoked=await share(),expired=await share();
 await db.query("update briefready_reviews set revoked=true where id=$1",[revoked]);
 await db.exec("reset role");
 await db.query("update briefready_reviews set expires_at=now()-interval '1 day' where id=$1",[expired]);
 await as(b);
 assert.equal((await db.query("delete from briefready_versions returning revision")).rows.length,0);
 for(const name of ["briefready_reviews","briefready_projects","briefready_versions"])
   assert.equal((await db.query("select * from "+name)).rows.length,0);
 await assert.rejects(share());
 await as(null);
 await assert.rejects(db.query("select * from briefready_reviews"));
 const call=async(id,body=null)=>(await db.query("select briefready_link($1,$2) as value",[id,body])).rows[0].value;
 assert.equal(await call(revoked),null);assert.equal(await call(expired),null);
 assert.deepEqual(await call(link),{tasks:["Website"],questions:["Budget?"]});
 const response={decision:"approve",tasks:[true],answers:["₹8000"],note:"OK"};
 assert.equal(await call(link,{...response,tasks:[false]}),null);
 assert.equal(await call(link,response),true);assert.equal(await call(link,response),false);
 assert.equal(await call(link),null);
 await as(a);
 assert.deepEqual((await db.query("select response from briefready_reviews where id=$1",[link])).rows[0].response,response);
 assert.deepEqual((await db.query("delete from briefready_versions where revision=2 returning revision")).rows,[{revision:2}]);
 assert.deepEqual((await db.query("select revision from briefready_projects")).rows,[{revision:1}]);
 assert.equal((await db.query("select * from briefready_reviews")).rows.length,0);
 await db.query("delete from briefready_versions");
 assert.equal((await db.query("select * from briefready_projects")).rows.length,0);
 console.log("PostgreSQL tests passed: account isolation, version conflicts, history, owner deletion and cascade, expiry, revocation and one-time client replies");
}finally{await db.close();}
