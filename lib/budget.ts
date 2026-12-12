import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";

export function reserveAnalysis(): boolean {
  const path = process.env.FIRST_DOLLAR_DB_PATH;
  if (!path || path === ":memory:") throw new Error("Persistent database path required");
  const filename = resolve(path);
  mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  try {
    db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ai_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL CHECK(used >= 0));");
    const day = new Date().toISOString().slice(0,10);
    const result = db.prepare("INSERT INTO ai_budget(day,used) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<10").run(day);
    return Number(result.changes) === 1;
  } finally { db.close(); }
}
