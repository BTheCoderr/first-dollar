import { withProspects } from "../../../lib/prospects";
import { timingSafeEqual } from "node:crypto";
export const runtime="nodejs";
const stages=["New","Qualified","Drafted","Contacted","Replied","Discovery","Proposal","Paid","Delivered","Opted out"];
function authorized(r:Request){const s=process.env.ANALYZER_ACCESS_TOKEN;const a=Buffer.from(r.headers.get("authorization")||"");const b=Buffer.from("Bearer "+(s||""));return !!s&&s.length>=32&&a.length===b.length&&timingSafeEqual(a,b);}
function reply(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
function setup(db:Parameters<Parameters<typeof withProspects>[0]>[0]){
 db.exec("CREATE TABLE IF NOT EXISTS sales_pipeline(name TEXT PRIMARY KEY COLLATE NOCASE,email TEXT NOT NULL,source TEXT NOT NULL,offer TEXT NOT NULL,status TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sales_metadata(key TEXT PRIMARY KEY); BEGIN IMMEDIATE");
 try {
 if(!db.prepare("SELECT key FROM sales_metadata WHERE key='seed-v1'").get()){
 const add=db.prepare("INSERT OR IGNORE INTO sales_pipeline VALUES (?,?,?,?,?)");
 for(const name of ["Briden Mechanical","Greenwood Plumbing","Pinette Plumbing","Burns SEO & Advertising","GroundSet Digital","Eleven Shores Digital","Punch Creatives","Black Door Creative","Digital Lead Metrics"])add.run(name,"","","Confirm discovery opportunity","Contacted");
 add.run("Rego Services","info@rego-services.com","https://rego-services.com/heating","Heating second-opinion funnel","Drafted");
 add.run("Anytime Plumbing","Office@AnytimePlumbingandHeating.com","https://www.anytimeplumbingandheating.com/","Heating repair intake","Drafted");
 add.run("Ductless Master HVAC","info@ductlessmasterhvac.com","https://ductlessmasterhvac.com/","Heat pump readiness","Drafted");
 db.exec("INSERT INTO sales_metadata VALUES ('seed-v1')");
 }
 db.exec("COMMIT");
 }catch(e){db.exec("ROLLBACK");throw e;}
}
export async function GET(r:Request){if(!authorized(r))return reply({error:"Unauthorized"},401);try{return reply(withProspects(db=>{setup(db);return db.prepare("SELECT * FROM sales_pipeline ORDER BY name").all();}));}catch{return reply({error:"Storage unavailable"},503);}}
export async function POST(r:Request){if(!authorized(r))return reply({error:"Unauthorized"},401);try{
 const raw=await r.text();if(raw.length>8000)return reply({error:"Input too large"},413);
 const x=JSON.parse(raw);if(!x||typeof x.name!=="string"||!x.name.trim()||x.name.length>200||!stages.includes(x.status))return reply({error:"Invalid prospect"},400);
 return withProspects(db=>{setup(db);if(x.action==="status"){const result=db.prepare("UPDATE sales_pipeline SET status=? WHERE name=?").run(x.status,x.name);return reply({ok:!!result.changes},result.changes?200:404);}
 if(!["email","source","offer"].every(k=>typeof x[k]==="string"&&x[k].length<=2000)||!x.offer.trim())return reply({error:"Invalid fields"},400);
 if(x.source&&!["http:","https:"].includes(new URL(x.source).protocol))return reply({error:"Invalid source"},400);
 const result=db.prepare("INSERT OR IGNORE INTO sales_pipeline VALUES (?,?,?,?,?)").run(x.name.trim(),x.email.trim(),x.source,x.offer,x.status);return reply({ok:!!result.changes},result.changes?201:409);});
 }catch{return reply({error:"Request failed"},400);}}
