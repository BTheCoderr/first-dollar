import {withProspects} from "../../../lib/prospects";
import {timingSafeEqual} from "node:crypto";
export const runtime="nodejs";
function reply(x:unknown,status=200){return Response.json(x,{status,headers:{"Cache-Control":"no-store"}})}
function auth(r:Request){const s=process.env.ANALYZER_ACCESS_TOKEN;const a=Buffer.from(r.headers.get("authorization")||"");const b=Buffer.from("Bearer "+(s||""));return !!s&&s.length>=32&&a.length===b.length&&timingSafeEqual(a,b)}
function setup(db:Parameters<Parameters<typeof withProspects>[0]>[0]){db.exec("CREATE TABLE IF NOT EXISTS pilot_leads(id INTEGER PRIMARY KEY, name TEXT NOT NULL,email TEXT NOT NULL,details TEXT NOT NULL,consent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,status TEXT NOT NULL DEFAULT 'new')")}
export async function GET(r:Request){if(!auth(r))return reply({error:"Unauthorized"},401);try{return reply(withProspects(db=>{setup(db);return db.prepare("SELECT * FROM pilot_leads ORDER BY id DESC LIMIT 100").all()}))}catch{return reply({error:"Storage unavailable"},503)}}
export async function POST(r:Request){
 if(process.env.PILOT_LEADS_ENABLED!=="true")return reply({error:"Intake disabled"},503);
 // Private pilot testing only until tenant isolation and abuse controls are verified.
 if(!auth(r))return reply({error:"Unauthorized"},401);
 try{const reader=r.body?.getReader();if(!reader)return reply({error:"Missing body"},400);let raw="",size=0;const d=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:"Too large"},413)}raw+=d.decode(value,{stream:true})}const x=JSON.parse(raw+d.decode());
 if(!x||x.consent!==true||typeof x.name!=="string"||!x.name.trim()||x.name.length>120||typeof x.email!=="string"||x.email.length>254||!/^\S+@\S+\.\S+$/.test(x.email)||typeof x.details!=="string"||!x.details.trim()||x.details.length>1000)return reply({error:"Invalid submission"},400);
 return withProspects(db=>{setup(db);const result=db.prepare("INSERT INTO pilot_leads(name,email,details) VALUES (?,?,?)").run(x.name.trim(),x.email.trim(),x.details.trim());return reply({id:Number(result.lastInsertRowid)},201)});
 }catch{return reply({error:"Submission failed"},400)}
}
