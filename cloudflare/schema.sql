-- First Dollar sales database schema — Cloudflare D1 / SQLite.
-- Internal-only. Never expose this database as a public Data API.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sales_pipeline (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  offer TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New','Qualified','Drafted','Contacted','Replied','Discovery','Proposal','Paid','Delivered','Opted out')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS pipeline_status ON sales_pipeline(status);

CREATE TABLE IF NOT EXISTS outreach_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id INTEGER NOT NULL REFERENCES sales_pipeline(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','sent','replied','opted_out')),
  approved_at TEXT,
  sent_at TEXT,
  replied_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS outreach_prospect_status ON outreach_queue(prospect_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_outreach_per_prospect ON outreach_queue(prospect_id) WHERE status IN ('pending','approved','sent','replied');

CREATE TABLE IF NOT EXISTS outreach_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outreach_id INTEGER NOT NULL REFERENCES outreach_queue(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inbound_leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  details TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales_metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
