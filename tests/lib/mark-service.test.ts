import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHeartDb } from '@/lib/heart-db';
import { setUserMark, removeUserMark, getEffectiveLabel } from '@/lib/mark-service';

describe('mark-service', () => {
  let db: ReturnType<typeof openHeartDb>;
  let sid: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w','A',0,0)`).run();
    const r = db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count, ai_label) VALUES (1,0,0,1,'drain')`).run();
    sid = Number(r.lastInsertRowid);
  });

  it('setUserMark overrides AI label', () => {
    setUserMark(db, 'session', sid, 'nourish');
    expect(getEffectiveLabel(db, 'session', sid)).toBe('nourish');
  });

  it('removeUserMark falls back to AI label', () => {
    setUserMark(db, 'session', sid, 'nourish');
    removeUserMark(db, 'session', sid);
    expect(getEffectiveLabel(db, 'session', sid)).toBe('drain');
  });

  it('setUserMark twice updates (no duplicate row)', () => {
    setUserMark(db, 'session', sid, 'nourish');
    setUserMark(db, 'session', sid, 'skip');
    const rows = db.prepare(`SELECT * FROM mark WHERE source='user' AND target_id=?`).all(sid);
    expect(rows).toHaveLength(1);
    expect(getEffectiveLabel(db, 'session', sid)).toBe('skip');
  });
});
