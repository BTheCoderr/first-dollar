import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
export function withProspects<T>(fn:(db:DatabaseSync)=>T):T {
 const path=process.env.FIRST_DOLLAR_DB_PATH;
 if(!path||path===":memory:")throw new Error("Persistent database required");
 const file=resolve(path);mkdirSync(dirname(file),{recursive:true,mode:0o700});
 const db=new DatabaseSync(file);
 try {
 db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS prospects(id INTEGER PRIMARY KEY, name TEXT NOT NULL, source TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','qualified','drafted','contacted','replied','won','lost')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(name,source));
 CREATE TABLE IF NOT EXISTS prospect_evidence(id INTEGER PRIMARY KEY, prospect_id INTEGER NOT NULL REFERENCES prospects(id), observation TEXT NOT NULL, source TEXT NOT NULL, verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(prospect_id,observation,source));
 CREATE TABLE IF NOT EXISTS prospect_analyses(id INTEGER PRIMARY KEY, evidence_id INTEGER NOT NULL REFERENCES prospect_evidence(id), result_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 `);
 return fn(db);
 } finally {db.close();}
}
export function saveAnalysis(input:{business:string;source:string;observation:string},result:{opportunity:string;hypothesis:string;verificationNeeded:string;draft:string}){
 return withProspects(db=>{
 db.exec("BEGIN IMMEDIATE");
 try {
 db.prepare("INSERT INTO prospects(name,source) VALUES (?,?) ON CONFLICT(name,source) DO NOTHING").run(input.business.trim(),input.source);
 const prospect=db.prepare("SELECT id FROM prospects WHERE name=? AND source=?").get(input.business.trim(),input.source)!;
 db.prepare("INSERT INTO prospect_evidence(prospect_id,observation,source) VALUES (?,?,?) ON CONFLICT(prospect_id,observation,source) DO NOTHING").run(prospect.id,input.observation,input.source);
 const evidence=db.prepare("SELECT id FROM prospect_evidence WHERE prospect_id=? AND observation=? AND source=?").get(prospect.id,input.observation,input.source)!;
 db.prepare("INSERT INTO prospect_analyses(evidence_id,result_json) VALUES (?,?)").run(evidence.id,JSON.stringify(result));
 db.exec("COMMIT");return Number(prospect.id);
 }catch(e){db.exec("ROLLBACK");throw e;}
 });
}
