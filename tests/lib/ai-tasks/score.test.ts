import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { scoreSession } from '@/lib/ai-tasks/score';

describe('scoreSession', () => {
  let db: ReturnType<typeof openHeartDb>;
  let sid: number;

  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES (?, ?, 0, 0)`).run('w1', 'A');
    const r = db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, 0, 0, 2)`).run();
    sid = Number(r.lastInsertRowid);
    db.prepare(`INSERT INTO message (session_id, is_self, content, msg_type, sent_at) VALUES (?, 1, 'hi', 'text', 0)`).run(sid);
    db.prepare(`INSERT INTO message (session_id, is_self, content, msg_type, sent_at) VALUES (?, 0, 'hello', 'text', 1)`).run(sid);
    vi.clearAllMocks();
  });

  it('writes ai_label/emotion/summary on session and mark row', async () => {
    (callDeepSeek as any).mockResolvedValue({
      label: 'nourish', emotion: 0.7, summary: 's', reason: 'r',
    });
    await scoreSession(db, sid);
    const row = db.prepare('SELECT ai_label, ai_emotion, ai_summary FROM session WHERE id=?').get(sid) as any;
    expect(row.ai_label).toBe('nourish');
    expect(row.ai_emotion).toBe(0.7);
    const mark = db.prepare('SELECT * FROM mark WHERE source=?').get('ai') as any;
    expect(mark.label).toBe('nourish');
  });

  it('leaves session.ai_label null when DeepSeek returns null', async () => {
    (callDeepSeek as any).mockResolvedValue(null);
    await scoreSession(db, sid);
    const row = db.prepare('SELECT ai_label FROM session WHERE id=?').get(sid) as any;
    expect(row.ai_label).toBeNull();
  });
});
