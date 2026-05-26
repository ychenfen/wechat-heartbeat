import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHeartDb } from '@/lib/heart-db';

describe('heart-db', () => {
  let dbPath: string;
  beforeEach(() => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
  });

  it('creates schema on first open', () => {
    const db = openHeartDb(dbPath);
    const tables = db.prepare(
      `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`
    ).all().map((r: any) => r.name);
    expect(tables).toEqual(
      expect.arrayContaining(['contact', 'session', 'message', 'mark', 'event'])
    );
    db.close();
  });

  it('enforces unique user mark per session', () => {
    const db = openHeartDb(dbPath);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen)
                VALUES (?, ?, ?, ?)`).run('w1', 'A', 0, 0);
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count)
                VALUES (1, 0, 0, 1)`).run();
    db.prepare(`INSERT INTO mark (target_type, target_id, label, source, created_at)
                VALUES ('session', 1, 'nourish', 'user', 0)`).run();
    expect(() =>
      db.prepare(`INSERT INTO mark (target_type, target_id, label, source, created_at)
                  VALUES ('session', 1, 'nourish', 'user', 1)`).run()
    ).toThrow();
    db.close();
  });
});
