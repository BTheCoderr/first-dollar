// Private First Dollar sales API. Runtime: Cloudflare Workers + bound D1.
// ADMIN_TOKEN is a Worker secret, not a public frontend environment variable.
// All sensitive paths fail closed until ADMIN_TOKEN is provisioned.
const json=(data,status=200,origin)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...(origin?{"Access-Control-Allow-Origin":origin,"Vary":"Origin"}:{})}});
const stages=new Set(["New","Qualified","Drafted","Contacted","Replied","Discovery","Proposal","Paid","Delivered","Opted out"]);
async function authorize(request,secret){
  if(!secret||secret.length<32)return false;
  const actual=request.headers.get("Authorization")||"";
  const expected="Bearer "+secret;
  const encoder=new TextEncoder();
  const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(actual)),crypto.subtle.digest("SHA-256",encoder.encode(expected))]);
  const aa=new Uint8Array(a),bb=new Uint8Array(b);
  let diff=0;for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];return diff===0;
}
async function requestBody(request){
  const length=Number(request.headers.get("content-length")||0);
  if(length>12000)throw Error("Too large");
  const body=await request.text();if(new TextEncoder().encode(body).byteLength>12000)throw Error("Too large");
  return JSON.parse(body);
}
function options(origin){
  if(!origin)return new Response(null,{status:403});
  return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization,Content-Type","Access-Control-Max-Age":"600"}});
}
async function prospects(request,db,origin){
  if(request.method==="GET"){
    const rows=await db.prepare("SELECT id,name,email,source,offer,status,created_at,updated_at FROM sales_pipeline ORDER BY updated_at DESC,id DESC LIMIT 500").all();
    return json(rows.results,200,origin);
  }
  const data=await requestBody(request);
  if(data?.action==="status"){
    if(!Number.isSafeInteger(data.id)||data.id<1||!stages.has(data.status))return json({error:"Invalid update"},400,origin);
    const old=await db.prepare("SELECT status FROM sales_pipeline WHERE id=?").bind(data.id).first();
    if(!old)return json({error:"Not found"},404,origin);
    if(old.status==="Opted out"&&data.status!=="Opted out")return json({error:"Opt-out cannot be reversed from this API"},409,origin);
    await db.prepare("UPDATE sales_pipeline SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.status,data.id).run();
    return json({ok:true},200,origin);
  }
  const name=typeof data?.name==="string"?data.name.trim():"";
  const email=typeof data?.email==="string"?data.email.trim():"";
  const source=typeof data?.source==="string"?data.source.trim():"";
  const offer=typeof data?.offer==="string"?data.offer.trim():"";
  if(!name||name.length>200||email.length>254||(email&&!/^\S+@\S+\.\S+$/.test(email))||source.length>2000||offer.length>2000||!offer||!stages.has(data?.status||"New"))return json({error:"Invalid prospect"},400,origin);
  if(source){try{if(!["http:","https:"].includes(new URL(source).protocol))return json({error:"Invalid URL"},400,origin);}catch{return json({error:"Invalid URL"},400,origin);}}
  const old=await db.prepare("SELECT id FROM sales_pipeline WHERE name=?").bind(name).first();
  if(old)return json({error:"Duplicate prospect"},409,origin);
  await db.prepare("INSERT INTO sales_pipeline(name,email,source,offer,status) VALUES(?,?,?,?,?)").bind(name,email,source,offer,data.status||"New").run();
  return json({ok:true},201,origin);
}
async function outreach(request,db,origin){
  if(request.method==="GET"){
    const rows=await db.prepare(`SELECT o.id,p.name AS prospect_name,o.recipient,o.subject,o.body,o.status,o.approved_at,o.sent_at,o.replied_at,o.created_at,
      (SELECT COUNT(*) FROM outreach_events e WHERE e.outreach_id=o.id) AS event_count FROM outreach_queue o JOIN sales_pipeline p ON p.id=o.prospect_id
      ORDER BY o.id DESC LIMIT 200`).all();
    return json(rows.results,200,origin);
  }
  const data=await requestBody(request),action=data?.action;
  if(action==="queue"){
    const name=typeof data.name==="string"?data.name.trim():"";
    const recipient=typeof data.recipient==="string"?data.recipient.trim():"";
    const subject=typeof data.subject==="string"?data.subject.trim():"";
    const body=typeof data.body==="string"?data.body.trim():"";
    if(!name||recipient.length>254||!/^\S+@\S+\.\S+$/.test(recipient)||!subject||subject.length>180||!body||body.length>6000)return json({error:"Invalid draft"},400,origin);
    const prospect=await db.prepare("SELECT id,status FROM sales_pipeline WHERE name=?").bind(name).first();
    if(!prospect||prospect.status==="Opted out")return json({error:"Unknown or opted-out prospect"},409,origin);
    const exists=await db.prepare("SELECT id FROM outreach_queue WHERE prospect_id=? AND status IN ('pending','approved','sent','replied') LIMIT 1").bind(prospect.id).first();
    if(exists)return json({error:"Prospect already has outreach"},409,origin);
    const results=await db.batch([
      db.prepare("INSERT INTO outreach_queue(prospect_id,recipient,subject,body) VALUES(?,?,?,?)").bind(prospect.id,recipient,subject,body),
      db.prepare("UPDATE sales_pipeline SET status='Drafted',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('New','Qualified')").bind(prospect.id)
    ]);
    return json({ok:true,id:results[0].meta.last_row_id},201,origin);
  }
  if(!["approve","mark_sent","record_reply","opt_out"].includes(action)||!Number.isSafeInteger(data?.id)||data.id<1)return json({error:"Invalid action"},400,origin);
  const record=await db.prepare(`SELECT o.id,o.status,o.prospect_id,p.status AS prospect_status FROM outreach_queue o JOIN sales_pipeline p ON p.id=o.prospect_id WHERE o.id=?`).bind(data.id).first();
  if(!record)return json({error:"Not found"},404,origin);
  if(action!=="opt_out"&&record.prospect_status==="Opted out")return json({error:"Prospect opted out"},409,origin);
  const current=record.status,expected=action==="approve"?"pending":action==="mark_sent"?"approved":action==="record_reply"?"sent":null;
  if((expected&&current!==expected)||(action==="opt_out"&&current==="opted_out"))return json({error:"Invalid stage transition"},409,origin);
  const next=action==="approve"?"approved":action==="mark_sent"?"sent":action==="record_reply"?"replied":"opted_out";
  const stamp=action==="approve"?"approved_at":action==="mark_sent"?"sent_at":action==="record_reply"?"replied_at":null;
  const allowedUpdates={approved_at:"UPDATE outreach_queue SET status=?,approved_at=CURRENT_TIMESTAMP WHERE id=?",sent_at:"UPDATE outreach_queue SET status=?,sent_at=CURRENT_TIMESTAMP WHERE id=?",replied_at:"UPDATE outreach_queue SET status=?,replied_at=CURRENT_TIMESTAMP WHERE id=?",none:"UPDATE outreach_queue SET status=? WHERE id=?"};
  const statement=db.prepare(allowedUpdates[stamp||"none"]).bind(next,data.id);
  const queries=[statement,db.prepare("INSERT INTO outreach_events(outreach_id,kind,detail) VALUES(?,?,?)").bind(data.id,action,typeof data.detail==="string"?data.detail.slice(0,500):"")];
  if(action==="mark_sent")queries.push(db.prepare("UPDATE sales_pipeline SET status='Contacted',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(record.prospect_id));
  if(action==="record_reply")queries.push(db.prepare("UPDATE sales_pipeline SET status='Replied',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(record.prospect_id));
  if(action==="opt_out"){queries.push(db.prepare("UPDATE sales_pipeline SET status='Opted out',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(record.prospect_id));queries.push(db.prepare("UPDATE outreach_queue SET status='opted_out' WHERE prospect_id=? AND status IN ('pending','approved')").bind(record.prospect_id));}
  await db.batch(queries);
  return json({ok:true,status:next},200,origin);
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==="/health"&&request.method==="GET")return json({status:env.DB&&env.ADMIN_TOKEN?.length>=32?"ready":"locked"});
    const requestOrigin=request.headers.get("Origin");
    const allowedOrigins=(env.ALLOWED_ORIGINS||"").split(",").map(s=>s.trim()).filter(Boolean);
    const origin=requestOrigin&&allowedOrigins.includes(requestOrigin)?requestOrigin:null;
    if(request.method==="OPTIONS")return options(origin);
    if(requestOrigin&&!origin)return json({error:"Origin not allowed"},403);
    if(!env.DB||!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return json({error:"Not configured"},503,origin);
    if(!(await authorize(request,env.ADMIN_TOKEN)))return json({error:"Unauthorized"},401,origin);
    if(!["GET","POST"].includes(request.method))return json({error:"Method not allowed"},405,origin);
    try{
      if(url.pathname==="/api/prospects")return await prospects(request,env.DB,origin);
      if(url.pathname==="/api/outreach")return await outreach(request,env.DB,origin);
      return json({error:"Not found"},404,origin);
    }catch{return json({error:"Request failed"},500,origin);}
  }
};
