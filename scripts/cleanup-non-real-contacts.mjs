#!/usr/bin/env node
// One-shot cleanup: remove polluted contact rows (and their dependent
// session/message/mark/event rows) from ~/.heartbeat/heart.db.
//
// Polluted = enterprise WeChat customer-service placeholders (`@openim`,
// `@platform`, `@app` suffixed) plus a known set of system accounts.
//
// Schema (heart.db):
//   contact(id, wxid, ...)
//   session(id, contact_id, ...)
//   message(id, session_id, ...)
//   mark(id, target_type, target_id, ...)   -- polymorphic: target_type in {'session','contact'}
//   event(id, contact_id, source_session_id, ...)

import Database from 'better-sqlite3';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DB_PATH = join(homedir(), '.heartbeat', 'heart.db');

const SYSTEM_ACCOUNTS = [
  'brandservicesessionholder',
  'brandsessionholder',
  'notifymessage',
  'weixin',
  'weixinteam',
  'medianote',
  'newsapp',
  'fmessage',
  'qmessage',
  'qqmail',
  'tmessage',
  'qqsync',
  'floatbottle',
  'lbsapp',
  'shakeapp',
  'feedsapp',
  'voipapp',
  'officialaccounts',
  'helper_entry',
];

const sysPh = SYSTEM_ACCOUNTS.map(() => '?').join(',');

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

const polluted = db
  .prepare(
    `SELECT id, wxid, display_name FROM contact WHERE
       wxid LIKE '%@openim%' OR
       wxid LIKE '%@platform%' OR
       wxid LIKE '%@app%' OR
       wxid IN (${sysPh})`,
  )
  .all(...SYSTEM_ACCOUNTS);

if (polluted.length === 0) {
  console.log('No polluted contacts found. Nothing to do.');
  db.close();
  process.exit(0);
}

console.log(`Found ${polluted.length} polluted contacts:`);
for (const row of polluted) {
  console.log(`  - id=${row.id} wxid=${row.wxid} display_name=${row.display_name}`);
}

const contactIds = polluted.map((r) => r.id);
const cidPh = contactIds.map(() => '?').join(',');

let deletedContacts = 0;
let deletedSessions = 0;
let deletedMessages = 0;
let deletedMarks = 0;
let deletedEvents = 0;

const tx = db.transaction(() => {
  // 1. Collect all session IDs for these contacts.
  const sessionIds = db
    .prepare(`SELECT id FROM session WHERE contact_id IN (${cidPh})`)
    .all(...contactIds)
    .map((r) => r.id);

  const sidPh = sessionIds.length ? sessionIds.map(() => '?').join(',') : null;

  // 2. FK-safe order: mark -> event -> message -> session -> contact.

  // marks targeting any of our sessions
  if (sidPh) {
    deletedMarks += db
      .prepare(`DELETE FROM mark WHERE target_type='session' AND target_id IN (${sidPh})`)
      .run(...sessionIds).changes;
  }
  // marks targeting any of our contacts
  deletedMarks += db
    .prepare(`DELETE FROM mark WHERE target_type='contact' AND target_id IN (${cidPh})`)
    .run(...contactIds).changes;

  // events for these contacts
  deletedEvents = db
    .prepare(`DELETE FROM event WHERE contact_id IN (${cidPh})`)
    .run(...contactIds).changes;

  // messages in our sessions
  if (sidPh) {
    deletedMessages = db
      .prepare(`DELETE FROM message WHERE session_id IN (${sidPh})`)
      .run(...sessionIds).changes;
  }

  // sessions for these contacts
  deletedSessions = db
    .prepare(`DELETE FROM session WHERE contact_id IN (${cidPh})`)
    .run(...contactIds).changes;

  // finally, the contacts themselves
  deletedContacts = db
    .prepare(`DELETE FROM contact WHERE id IN (${cidPh})`)
    .run(...contactIds).changes;
});

tx();

console.log(
  `\nDeleted ${deletedContacts} contacts, ${deletedSessions} sessions, ${deletedMessages} messages, ${deletedMarks} marks, ${deletedEvents} events`,
);

db.close();
