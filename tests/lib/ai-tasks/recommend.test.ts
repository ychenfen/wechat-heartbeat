import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { recommendContacts } from '@/lib/ai-tasks/recommend';

describe('recommendContacts', () => {
  let db: ReturnType<typeof openHeartDb>;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    vi.clearAllMocks();
  });

  it('returns AI picks with reasons', async () => {
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, ?)`)
      .run(Math.floor(Date.now() / 1000));
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, ?, ?, 5)`)
      .run(Math.floor(Date.now() / 1000) - 86400, Math.floor(Date.now() / 1000) - 86000);
    (callDeepSeek as any).mockResolvedValue({ picks: [{ contact_id: 1, reason: 'because' }] });
    const picks = await recommendContacts(db);
    expect(picks).toEqual([{ contact_id: 1, reason: 'because' }]);
  });

  it('returns empty when no candidate contacts', async () => {
    const picks = await recommendContacts(db);
    expect(picks).toEqual([]);
  });

  it('returns empty when DeepSeek fails (fallback)', async () => {
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, ?)`)
      .run(Math.floor(Date.now() / 1000));
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, ?, ?, 5)`)
      .run(Math.floor(Date.now() / 1000) - 86400, Math.floor(Date.now() / 1000) - 86000);
    (callDeepSeek as any).mockResolvedValue(null);
    const picks = await recommendContacts(db);
    expect(picks).toEqual([]);
  });
});
