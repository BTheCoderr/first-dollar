import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "./worker.mjs";

function database() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  return {
    prepare(sql) {
      const bound = db.prepare(sql);
      return {
        bind(...values) { 
          const wrapper = {
            first: async () => bound.get(...values),
            all: async () => ({results:bound.all(...values)}),
            run: async () => {const r=bound.run(...values);return {success:true,meta:{last_row_id:Number(r.lastInsertRowid),changes:Number(r.changes)}};},
          };
          return wrapper;
        }
      };
    },
    async batch(statements) {
      db.exec("BEGIN IMMEDIATE");
      try {const results=[];for(const item of statements)results.push(await item.run());db.exec("COMMIT");return results;}
      catch(e){db.exec("ROLLBACK");throw e;}
    },
    close() {db.close();}
  };
}
function harness() {
 const env={DB:database(),ADMIN_TOKEN:"x".repeat(40),ALLOWED_ORIGINS:"https://bthecoderr.github.io"};
 const call=async (path,body,token=env.ADMIN_TOKEN,origin=null)=>{
   const headers={Authorization:"Bearer "+token};
   if(origin)headers.Origin=origin;
   if(body!==undefined)headers["Content-Type"]="application/json";
   const req=new Request("https://test.worker"+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body)});
   const response=await worker.fetch(req,env);
   return {status:response.status,data:await response.json(),headers:response.headers};
 };
 return {env,call};
}
test("private endpoints fail closed, origin restricted, and health contains no records",async()=>{
 const {env,call}=harness();
 assert.equal((await call("/api/prospects",undefined,"wrong")).status,401);
 assert.equal((await call("/api/prospects",undefined,env.ADMIN_TOKEN,"https://untrusted.example")).status,403);
 assert.equal((await call("/health",undefined,"wrong")).data.status,"ready");
 delete env.ADMIN_TOKEN;
 assert.equal((await call("/health")).data.status,"locked");
 assert.equal((await call("/api/outreach")).status,503);
 env.DB.close();
});
test("prospect, approval, opt-out lifecycle and duplicate controls",async()=>{
 const {env,call}=harness();
 const draft={action:"queue",name:"Example Services",recipient:"hello@example.org",subject:"A useful suggestion",body:"This is only synthetic data."};
 assert.equal((await call("/api/prospects",{name:"Example Services",email:"hello@example.org",offer:"Better intake",status:"New"})).status,201);
 assert.equal((await call("/api/prospects",{name:"example services",email:"other@example.org",offer:"Different"})).status,409);
 const prospects=await call("/api/prospects");
 assert.equal(prospects.data.length,1);
 assert.equal((await call("/api/outreach",draft)).status,201);
 assert.equal((await call("/api/outreach",draft)).status,409);
 assert.equal((await call("/api/outreach",{action:"mark_sent",id:1})).status,409);
 assert.equal((await call("/api/outreach",{action:"approve",id:1})).data.status,"approved");
 assert.equal((await call("/api/outreach",{action:"mark_sent",id:1})).data.status,"sent");
 assert.equal((await call("/api/outreach",{action:"record_reply",id:1})).data.status,"replied");
 assert.equal((await call("/api/outreach",{action:"opt_out",id:1})).data.status,"opted_out");
 assert.equal((await call("/api/outreach",draft)).status,409);
 assert.equal((await call("/api/prospects")).data[0].status,"Opted out");
 assert.equal((await call("/api/prospects",{action:"status",id:1,status:"New"})).status,409);
 assert.equal((await call("/api/outreach")).data[0].event_count,4);
 env.DB.close();
});
test("unsafe inputs are rejected without changing the database",async()=>{
 const {env,call}=harness();
 assert.equal((await call("/api/prospects",{name:"Example",source:"javascript:alert(1)",offer:"Lead capture"})).status,400);
 assert.equal((await call("/api/prospects",{name:"Example",offer:"Lead capture",email:"invalid-at"})).status,400);
 assert.equal((await call("/api/outreach",{action:"queue",name:"Example",recipient:"invalid",subject:"Hello",body:"Hi"})).status,400);
 assert.equal((await call("/api/prospects")).data.length,0);
 env.DB.close();
});
