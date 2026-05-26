import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { extractEvents } from '@/lib/ai-tasks/events';

describe('extractEvents', () => {
  let db: ReturnType<typeof openHeartDb>;
  let cid: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    const r = db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, 0)`).run();
    cid = Number(r.lastInsertRowid);
    vi.clearAllMocks();
  });

  it('inserts events when AI returns them', async () => {
    // Need at least one session for extractEvents to call AI
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count, ai_summary) VALUES (?, ?, ?, 1, 's')`)
      .run(cid, Math.floor(Date.now() / 1000) - 1000, Math.floor(Date.now() / 1000) - 500);
    (callDeepSeek as any).mockResolvedValue({
      events: [{ occurred_at: 1700000000, title: 'birthday', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    const rows = db.prepare('SELECT * FROM event WHERE contact_id=?').all(cid);
    expect(rows).toHaveLength(1);
  });

  it('replaces old events for the same contact (idempotent re-run)', async () => {
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count, ai_summary) VALUES (?, ?, ?, 1, 's')`)
      .run(cid, Math.floor(Date.now() / 1000) - 1000, Math.floor(Date.now() / 1000) - 500);
    (callDeepSeek as any).mockResolvedValueOnce({
      events: [{ occurred_at: 1, title: 'a', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    (callDeepSeek as any).mockResolvedValueOnce({
      events: [{ occurred_at: 2, title: 'b', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    const rows = db.prepare('SELECT * FROM event WHERE contact_id=?').all(cid) as any[];
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('b');
  });
});
