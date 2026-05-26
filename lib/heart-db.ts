import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { homedir } from 'node:os';

const DEFAULT_DB_PATH = process.env.HEART_DB_PATH ?? `${homedir()}/.heartbeat/heart.db`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS contact (
  id INTEGER PRIMARY KEY,
  wxid TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  remark TEXT,
  archived INTEGER DEFAULT 0,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS session (
  id INTEGER PRIMARY KEY,
  contact_id INTEGER NOT NULL REFERENCES contact(id),
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL,
  message_count INTEGER NOT NULL,
  my_msg_ratio REAL,
  ai_label TEXT,
  ai_emotion REAL,
  ai_summary TEXT,
  ai_score_raw TEXT
);
CREATE INDEX IF NOT EXISTS idx_session_contact_time ON session(contact_id, started_at DESC);
CREATE TABLE IF NOT EXISTS message (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES session(id),
  is_self INTEGER NOT NULL,
  content TEXT NOT NULL,
  msg_type TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_message_session ON message(session_id, sent_at);
CREATE TABLE IF NOT EXISTS mark (
  id INTEGER PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  label TEXT NOT NULL,
  source TEXT NOT NULL,
  reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mark_user_unique
  ON mark(target_type, target_id, label) WHERE source='user';
CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY,
  contact_id INTEGER NOT NULL REFERENCES contact(id),
  occurred_at INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  source_session_id INTEGER REFERENCES session(id)
);
CREATE INDEX IF NOT EXISTS idx_event_contact_time ON event(contact_id, occurred_at);
`;

export function openHeartDb(path: string = DEFAULT_DB_PATH): Database.Database {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

let _db: Database.Database | null = null;
export function heartDb(): Database.Database {
  if (!_db) _db = openHeartDb();
  return _db;
}
