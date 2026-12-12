"use client";
import { useState } from "react";
import Link from "next/link";
import "./studio.css";
const API = "https://first-dollar-sales-api.meetopia-baheem.workers.dev";
const stages = ["New","Qualified","Drafted","Contacted","Replied","Discovery","Proposal","Paid","Delivered","Opted out"];
type Prospect={id:number;name:string;email:string;source:string;offer:string;status:string};
type Outreach={id:number;prospect_name:string;recipient:string;subject:string;body:string;status:string;event_count:number;created_at:string};
export default function Studio(){
 const [token,setToken]=useState("");
 const [rows,setRows]=useState<Prospect[]>([]);
 const [drafts,setDrafts]=useState<Outreach[]>([]);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [tab,setTab]=useState<"pipeline"|"outreach">("pipeline");
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[source,setSource]=useState(""),[offer,setOffer]=useState("");
 const [selected,setSelected]=useState(""),[recipient,setRecipient]=useState(""),[subject,setSubject]=useState(""),[body,setBody]=useState("");
 async function api<T>(path:string,payload?:object):Promise<T>{
  const response=await fetch(API+path,{method:payload?"POST":"GET",cache:"no-store",headers:{"Authorization":"Bearer "+token,...(payload?{"Content-Type":"application/json"}:{})},body:payload?JSON.stringify(payload):undefined});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||"Request failed ("+response.status+")");
  return result as T;
 }
 async function refresh(){const [p,o]=await Promise.all([api<Prospect[]>("/api/prospects"),api<Outreach[]>("/api/outreach")]);setRows(p);setDrafts(o);setReady(true);}
 async function connect(){setBusy(true);setMessage("");try{await refresh();}catch(e){setReady(false);setRows([]);setDrafts([]);setMessage(String(e));}finally{setBusy(false);}}
 async function save(path:string,data:object,clear?:()=>void){setBusy(true);setMessage("");try{await api(path,data);await refresh();clear?.();setMessage("Saved successfully.");}catch(e){setMessage(String(e));}finally{setBusy(false);}}
 function pickBusiness(value:string){setSelected(value);const p=rows.find(x=>x.name===value);setRecipient(p?.email||"");setSubject(p?"A quick idea for "+p.name:"");setBody("");}
 const counts=[["Prospects",rows.length],["Contacted",rows.filter(x=>x.status==="Contacted").length],["Replies",rows.filter(x=>x.status==="Replied").length],["Paid",rows.filter(x=>x.status==="Paid").length]];
 return <div className="studio-shell">
  <header className="studio-nav"><Link href="/" className="wordmark">STUDIO<span> / OPERATIONS</span><i>.</i></Link><span>PRIVATE SALES WORKSPACE</span><button onClick={()=>{setToken("");setRows([]);setDrafts([]);setReady(false);setMessage("Disconnected.");}} disabled={!ready}>Lock workspace</button></header>
  <main className="studio-main">
  {!ready?<section className="studio-login"><span className="section-label">SECURE WORKSPACE</span><h1>Your pipeline.<br/>One place.</h1><p>Enter your private administrator token to access the sales database. This page never stores the token in the URL or browser storage.</p><label htmlFor="studio-token">Administrator access token</label><input id="studio-token" type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder="Enter private token" onKeyDown={e=>{if(e.key==="Enter")void connect();}}/><button onClick={()=>void connect()} disabled={busy||token.length<32}>{busy?"Connecting…":"Unlock workspace →"}</button><p role="status">{message}</p><small>Outreach is review-and-approve only. No automatic sending occurs here.</small></section>:
  <>
   <div className="studio-heading"><div><span className="section-label">OPERATIONS OVERVIEW</span><h1>Pipeline control</h1><p>Make the next customer conversation easier to track.</p></div><button className="studio-refresh" disabled={busy} onClick={()=>void connect()}>Refresh ↻</button></div>
   <div className="studio-metrics">{counts.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
   <div className="studio-tabs"><button className={tab==="pipeline"?"active":""} onClick={()=>setTab("pipeline")}>Prospects</button><button className={tab==="outreach"?"active":""} onClick={()=>setTab("outreach")}>Outreach <span>{drafts.length}</span></button></div>
   {tab==="pipeline"?<div className="studio-layout">
    <section className="studio-panel"><h2>Current prospects</h2><div className="studio-table-scroll"><table><thead><tr><th>Business</th><th>Opportunity</th><th>Status</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td><strong>{p.name}</strong><small>{p.email}</small>{p.source&&<a href={p.source} target="_blank" rel="noopener noreferrer">Evidence ↗</a>}</td><td>{p.offer}</td><td><select value={p.status} disabled={busy} aria-label={"Stage for "+p.name} onChange={e=>{void save("/api/prospects",{action:"status",id:p.id,status:e.target.value});}}>{stages.map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table>{rows.length===0&&<p>No prospects yet. Add the first verified business to get started.</p>}</div></section>
    <section className="studio-panel"><h2>Add a prospect</h2><form onSubmit={e=>{e.preventDefault();void save("/api/prospects",{name,email,source,offer,status:"New"},()=>{setName("");setEmail("");setSource("");setOffer("");});}} className="studio-form">
     <label>Business name<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label>
     <label>Contact email<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
     <label>Verified source URL<input type="url" value={source} onChange={e=>setSource(e.target.value)}/></label>
     <label>Specific opportunity<textarea required rows={4} value={offer} onChange={e=>setOffer(e.target.value)}/></label>
     <button disabled={busy}>Add to pipeline ↗</button></form></section>
   </div>:<div className="studio-layout">
    <section className="studio-panel"><h2>Approval queue</h2><p>Every message must be reviewed and approved. Clicking approve never sends an email.</p><div className="studio-drafts">{drafts.map(d=><article key={d.id}><div className="studio-draft-top"><strong>{d.prospect_name}</strong><span>{d.status}</span></div><small>To: {d.recipient}</small><h3>{d.subject}</h3><p className="studio-draft-body">{d.body}</p><div className="studio-draft-actions">
      {d.status==="pending"&&<button disabled={busy} onClick={()=>void save("/api/outreach",{action:"approve",id:d.id})}>Approve draft</button>}
      {d.status==="approved"&&<><a href={`mailto:${encodeURIComponent(d.recipient)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`}>Open in mail ↗</a><button disabled={busy} onClick={()=>void save("/api/outreach",{action:"mark_sent",id:d.id})}>I sent it</button></>}
      {d.status==="sent"&&<button disabled={busy} onClick={()=>void save("/api/outreach",{action:"record_reply",id:d.id})}>Record reply</button>}
      {d.status!=="opted_out"&&<button className="studio-optout" disabled={busy} onClick={()=>void save("/api/outreach",{action:"opt_out",id:d.id})}>Opt out</button>}
     </div><small>{d.event_count} recorded actions</small></article>)}{drafts.length===0&&<p>No drafts queued yet.</p>}</div></section>
    <section className="studio-panel"><h2>Prepare outreach</h2><form className="studio-form" onSubmit={e=>{e.preventDefault();void save("/api/outreach",{action:"queue",name:selected,recipient,subject,body},()=>{setSelected("");setRecipient("");setSubject("");setBody("");});}}>
     <label>Business<select required value={selected} onChange={e=>pickBusiness(e.target.value)}><option value="">Choose a prospect</option>{rows.filter(x=>x.status!=="Opted out").map(p=><option key={p.id}>{p.name}</option>)}</select></label>
     <label>Recipient<input required type="email" value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
     <label>Subject<input required maxLength={180} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
     <label>Message<textarea required rows={9} maxLength={6000} value={body} onChange={e=>setBody(e.target.value)}/></label>
     <button disabled={busy}>Queue for approval ↗</button></form></section>
   </div>}
   <p role="status" className="studio-message">{message}</p>
  </>}
  </main>
 </div>;
}
