import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/wx', () => ({ wxHistory: vi.fn() }));

import { wxHistory } from '@/lib/wx';
import { openHeartDb } from '@/lib/heart-db';
import { loadHistoryForContact } from '@/lib/history-loader';

describe('loadHistoryForContact', () => {
  let db: ReturnType<typeof openHeartDb>;
  let contactId: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    const r = db.prepare(
      `INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES (?, ?, 0, 0)`
    ).run('alice_id', 'Alice');
    contactId = Number(r.lastInsertRowid);
    vi.clearAllMocks();
  });

  it('inserts sessions + messages, groups by gap', async () => {
    const t = 1700000000;
    (wxHistory as any).mockResolvedValue([
      { sender: 'Alice', content: 'hi', timestamp: t, type: 'text' },
      { sender: '<me>', content: 'hi back', timestamp: t + 60, type: 'text' },
      { sender: 'Alice', content: 'later', timestamp: t + 5 * 3600, type: 'text' }, // gap > 4h
    ]);
    await loadHistoryForContact(db, contactId, 'alice_id', '<me>', '2024-01-01', '2024-12-31');

    expect(db.prepare('SELECT COUNT(*) c FROM session').get()).toEqual({ c: 2 });
    expect(db.prepare('SELECT COUNT(*) c FROM message').get()).toEqual({ c: 3 });
  });

  it('marks is_self correctly based on myNames', async () => {
    (wxHistory as any).mockResolvedValue([
      { sender: 'me', content: 'a', timestamp: 1000, type: 'text' },
      { sender: 'Alice', content: 'b', timestamp: 2000, type: 'text' },
    ]);
    await loadHistoryForContact(db, contactId, 'alice_id', 'me', '2024-01-01', '2024-12-31');
    const msgs = db.prepare('SELECT is_self FROM message ORDER BY sent_at').all() as any[];
    expect(msgs[0].is_self).toBe(1);
    expect(msgs[1].is_self).toBe(0);
  });
});
