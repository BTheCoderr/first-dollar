import { timingSafeEqual } from "node:crypto";
import { withProspects } from "../../../lib/prospects";
export const runtime = "nodejs";
type DB = Parameters<Parameters<typeof withProspects>[0]>[0];
type Action = "queue" | "approve" | "mark_sent" | "record_reply" | "opt_out";
const reply = (payload: unknown, status = 200) => Response.json(payload,{status,headers:{"Cache-Control":"no-store"}});
function authorized(request:Request){
  const secret=process.env.ANALYZER_ACCESS_TOKEN;
  if(!secret||secret.length<32)return false;
  const actual=Buffer.from(request.headers.get("authorization")||"");
  const expected=Buffer.from("Bearer "+secret);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
function setup(db:DB){
  db.exec(`CREATE TABLE IF NOT EXISTS sales_pipeline(name TEXT PRIMARY KEY COLLATE NOCASE,email TEXT NOT NULL,source TEXT NOT NULL,offer TEXT NOT NULL,status TEXT NOT NULL);\n  CREATE TABLE IF NOT EXISTS outreach_queue (
    id INTEGER PRIMARY KEY,
    prospect_name TEXT NOT NULL COLLATE NOCASE,
    recipient TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','sent','replied','opted_out')),
    approved_at TEXT,
    sent_at TEXT,
    replied_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(prospect_name) REFERENCES sales_pipeline(name)
  );
  CREATE INDEX IF NOT EXISTS outreach_by_prospect ON outreach_queue(prospect_name,status);
  CREATE TABLE IF NOT EXISTS outreach_events (
    id INTEGER PRIMARY KEY,
    outreach_id INTEGER NOT NULL REFERENCES outreach_queue(id),
    kind TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`);
}
async function readLimited(request:Request){
  const reader=request.body?.getReader();if(!reader)throw Error("Missing body");
  let bytes=0,raw="";const decoder=new TextDecoder();
  while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>12000){await reader.cancel();throw Error("Too large")}raw+=decoder.decode(part.value,{stream:true});}
  return JSON.parse(raw+decoder.decode()) as Record<string,unknown>;
}
export async function GET(request:Request){
  if(!authorized(request))return reply({error:"Unauthorized"},401);
  try{return reply(withProspects(db=>{setup(db);return db.prepare(`SELECT o.*, (SELECT COUNT(*) FROM outreach_events e WHERE e.outreach_id=o.id) AS event_count
  FROM outreach_queue o ORDER BY o.created_at DESC,o.id DESC LIMIT 200`).all();}));}catch{return reply({error:"Storage unavailable"},503);}
}
export async function POST(request:Request){
  if(!authorized(request))return reply({error:"Unauthorized"},401);
  let input:Record<string,unknown>;
  try{input=await readLimited(request);}catch{return reply({error:"Invalid request body"},400);}
  const action=input.action as Action;
  if(!["queue","approve","mark_sent","record_reply","opt_out"].includes(action))return reply({error:"Invalid action"},400);
  try{
    return withProspects(db=>{
      setup(db);
      db.exec("BEGIN IMMEDIATE");
      try{
        if(action==="queue"){
          const name=typeof input.name==="string"?input.name.trim():"";
          const recipient=typeof input.recipient==="string"?input.recipient.trim():"";
          const subject=typeof input.subject==="string"?input.subject.trim():"";
          const body=typeof input.body==="string"?input.body.trim():"";
          if(!name||name.length>200||recipient.length>254||!/^\S+@\S+\.\S+$/.test(recipient)||!subject||subject.length>180||!body||body.length>6000){db.exec("ROLLBACK");return reply({error:"Invalid draft fields"},400);}
          const prospect=db.prepare("SELECT status FROM sales_pipeline WHERE name=?").get(name) as {status:string}|undefined;
          if(!prospect||prospect.status==="Opted out"){db.exec("ROLLBACK");return reply({error:"Unknown or opted-out prospect"},409);}
          const active=db.prepare("SELECT id FROM outreach_queue WHERE prospect_name=? AND status IN ('pending','approved','sent','replied') LIMIT 1").get(name);
          if(active){db.exec("ROLLBACK");return reply({error:"Existing outreach for this prospect"},409);}
          const result=db.prepare("INSERT INTO outreach_queue(prospect_name,recipient,subject,body) VALUES (?,?,?,?)").run(name,recipient,subject,body);
          const id=Number(result.lastInsertRowid);
          db.prepare("INSERT INTO outreach_events(outreach_id,kind) VALUES (?,'queued')").run(id);
          db.prepare("UPDATE sales_pipeline SET status='Drafted' WHERE name=? AND status IN ('New','Qualified')").run(name);
          db.exec("COMMIT");return reply({id,status:"pending"},201);
        }
        if(typeof input.id!=="number"||!Number.isSafeInteger(input.id)||input.id<=0){db.exec("ROLLBACK");return reply({error:"Invalid id"},400);}
        const id=Number(input.id);
        const draft=db.prepare("SELECT id,prospect_name,status FROM outreach_queue WHERE id=?").get(id) as {id:number;prospect_name:string;status:string}|undefined;
        if(!draft){db.exec("ROLLBACK");return reply({error:"Not found"},404);}
        const prospect=db.prepare("SELECT status FROM sales_pipeline WHERE name=?").get(draft.prospect_name) as {status:string}|undefined;
        if(action!=="opt_out"&&prospect?.status==="Opted out"){db.exec("ROLLBACK");return reply({error:"Prospect opted out"},409);}
        const next=action==="approve"?"approved":action==="mark_sent"?"sent":action==="record_reply"?"replied":"opted_out";
        const expected=action==="approve"?"pending":action==="mark_sent"?"approved":action==="record_reply"?"sent":null;
        if(expected&&draft.status!==expected){db.exec("ROLLBACK");return reply({error:"Invalid stage transition"},409);}
        if(action==="opt_out"&&draft.status==="opted_out"){db.exec("ROLLBACK");return reply({error:"Already opted out"},409);}
        const timestamp=action==="approve"?", approved_at=CURRENT_TIMESTAMP":action==="mark_sent"?", sent_at=CURRENT_TIMESTAMP":action==="record_reply"?", replied_at=CURRENT_TIMESTAMP":"";
        db.prepare(`UPDATE outreach_queue SET status=?${timestamp} WHERE id=?`).run(next,id);
        if(action==="mark_sent")db.prepare("UPDATE sales_pipeline SET status='Contacted' WHERE name=?").run(draft.prospect_name);
        if(action==="record_reply")db.prepare("UPDATE sales_pipeline SET status='Replied' WHERE name=?").run(draft.prospect_name);
        if(action==="opt_out"){
          db.prepare("UPDATE sales_pipeline SET status='Opted out' WHERE name=?").run(draft.prospect_name);
          db.prepare("UPDATE outreach_queue SET status='opted_out' WHERE prospect_name=? AND status IN ('pending','approved')").run(draft.prospect_name);
        }
        const detail=typeof input.detail==="string"?input.detail.trim().slice(0,500):"";
        db.prepare("INSERT INTO outreach_events(outreach_id,kind,detail) VALUES (?,?,?)").run(id,action,detail);
        db.exec("COMMIT");return reply({ok:true,status:next});
      }catch(error){db.exec("ROLLBACK");throw error;}
    });
  }catch{return reply({error:"Storage unavailable"},503);}
}
