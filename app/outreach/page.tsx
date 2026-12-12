"use client";
import { useState } from "react";
type Prospect = {name:string;email:string;offer:string;status:string};
type Draft = {id:number;prospect_name:string;recipient:string;subject:string;body:string;status:string;approved_at:string|null;sent_at:string|null;replied_at:string|null;event_count:number};
export default function Outreach(){
 const [token,setToken]=useState("");const [prospects,setProspects]=useState<Prospect[]>([]);const [drafts,setDrafts]=useState<Draft[]>([]);const [loaded,setLoaded]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const [name,setName]=useState("");const [recipient,setRecipient]=useState("");const [subject,setSubject]=useState("");const [body,setBody]=useState("");
 async function get(path:string){const response=await fetch(path,{headers:{Authorization:"Bearer "+token},cache:"no-store"});if(!response.ok)throw Error("Access or storage error ("+response.status+")");return response.json();}
 async function load(){setBusy(true);try{const [p,d]=await Promise.all([get("/api/prospects"),get("/api/outreach")]);setProspects(p);setDrafts(d);setLoaded(true);setMessage("");}catch(e){setLoaded(false);setProspects([]);setDrafts([]);setMessage(String(e));}finally{setBusy(false);}}
 async function action(payload:object){setBusy(true);try{const response=await fetch("/api/outreach",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw Error(result.error||"Unable to save");setMessage("Saved.");const [p,d]=await Promise.all([get("/api/prospects"),get("/api/outreach")]);setProspects(p);setDrafts(d);if("id" in payload){ }else{setSubject("");setBody("");}}catch(e){setMessage(String(e));}finally{setBusy(false);}}
 function selectProspect(value:string){setName(value);const prospect=prospects.find(p=>p.name===value);setRecipient(prospect?.email||"");setSubject(prospect?"A quick idea for "+prospect.name:"");setBody("");}
 const counts={pending:drafts.filter(d=>d.status==="pending").length,approved:drafts.filter(d=>d.status==="approved").length,sent:drafts.filter(d=>d.status==="sent").length,replied:drafts.filter(d=>d.status==="replied").length};
 return <main><header><a href="/">FIRST DOLLAR.</a><span className="tag">Private outreach operations</span></header><h1>Outreach queue</h1><p>Prepare → approve → send manually → record replies. Nothing on this page automatically sends email.</p><label>Private access token <input type="password" autoComplete="off" value={token} onChange={e=>{setToken(e.target.value);setLoaded(false);setDrafts([])}} /></label><button disabled={busy||token.length<32} onClick={load}>Open outreach</button><p role="status">{message}</p>
 {loaded&&<><section style={{display:"flex",gap:15,flexWrap:"wrap",margin:"25px 0"}}>{Object.entries(counts).map(([label,num])=><div key={label} style={{background:"#e6ece6",padding:"13px 20px",borderRadius:8}}><strong>{num}</strong> {label}</div>)}</section>
 <section><h2>Prepare a personalized draft</h2><form onSubmit={e=>{e.preventDefault();void action({action:"queue",name,recipient,subject,body});}} style={{display:"grid",gap:12,maxWidth:740}}>
 <label>Prospect <select required value={name} onChange={e=>selectProspect(e.target.value)}><option value="">Select a business</option>{prospects.filter(p=>p.status!=="Opted out").map(p=><option key={p.name}>{p.name}</option>)}</select></label>
 <label>Recipient <input required type="email" value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
 <label>Subject <input required maxLength={180} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
 <label>Message <textarea required rows={9} maxLength={6000} value={body} onChange={e=>setBody(e.target.value)} style={{width:"100%"}}/></label>
 <button disabled={busy||!name||!recipient||!subject.trim()||!body.trim()}>Queue for approval</button></form></section>
 <section style={{marginTop:45}}><h2>Review and follow up</h2><p>Approval doesn't send. Open the recipient in your email client, send the exact reviewed draft, then mark it sent. Never contact opted-out prospects.</p>
 <div style={{display:"grid",gap:18}}>{drafts.map(d=><article key={d.id} style={{padding:22,border:"1px solid #bccbc0",borderRadius:10,background:"#fff"}}>
 <div style={{display:"flex",justifyContent:"space-between",gap:15,flexWrap:"wrap"}}><strong>{d.prospect_name}</strong><span>{d.status.toUpperCase()}</span></div>
 <p><strong>To:</strong> {d.recipient}<br/><strong>Subject:</strong> {d.subject}</p><pre style={{whiteSpace:"pre-wrap",fontFamily:"inherit",lineHeight:1.7,overflowWrap:"anywhere"}}>{d.body}</pre>
 <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
 {d.status==="pending"&&<button disabled={busy} onClick={()=>void action({action:"approve",id:d.id})}>Approve draft</button>}
 {d.status==="approved"&&<><a className="cta" target="_blank" rel="noopener noreferrer" href={`mailto:${encodeURIComponent(d.recipient)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`}>Open email draft ↗</a><button disabled={busy} onClick={()=>void action({action:"mark_sent",id:d.id})}>I sent this</button></>}
 {d.status==="sent"&&<button disabled={busy} onClick={()=>void action({action:"record_reply",id:d.id})}>Record a reply</button>}
 {d.status!=="opted_out"&&<button disabled={busy} onClick={()=>void action({action:"opt_out",id:d.id})}>Mark opted out</button>}
 </div><small>{d.event_count} logged action(s) · Email delivery is not automatically verified</small>
 </article>)}</div></section></>}
 </main>;
}
