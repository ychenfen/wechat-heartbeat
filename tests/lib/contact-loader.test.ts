import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/wx', () => ({
  wxSessions: vi.fn(),
}));

import { wxSessions } from '@/lib/wx';
import { openHeartDb } from '@/lib/heart-db';
import { syncContacts } from '@/lib/contact-loader';

describe('syncContacts', () => {
  let db: ReturnType<typeof openHeartDb>;
  beforeEach(() => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(dbPath);
    vi.clearAllMocks();
  });

  it('only inserts is_group=false contacts', async () => {
    (wxSessions as any).mockResolvedValue([
      { chat: 'Alice', username: 'alice_id', is_group: false, chat_type: 'private', timestamp: 1700000000 },
      { chat: 'Group A', username: 'group_id', is_group: true, chat_type: 'group', timestamp: 1700000000 },
      { chat: '公众号X', username: 'gh_test', is_group: false, chat_type: 'official_account', timestamp: 1700000000 },
      { chat: '客服系统', username: '12345@openim', chat_type: 'private', is_group: false, timestamp: 1700000000 },
    ]);
    await syncContacts(db);
    const rows = db.prepare('SELECT * FROM contact').all();
    expect(rows).toHaveLength(1);
    expect((rows[0] as any).wxid).toBe('alice_id');
  });

  it('upserts on existing wxid (updates last_seen)', async () => {
    (wxSessions as any).mockResolvedValueOnce([
      { chat: 'Alice', username: 'alice_id', is_group: false, chat_type: 'private', timestamp: 1700000000 },
    ]);
    await syncContacts(db);
    (wxSessions as any).mockResolvedValueOnce([
      { chat: 'Alice', username: 'alice_id', is_group: false, chat_type: 'private', timestamp: 1800000000 },
    ]);
    await syncContacts(db);
    const row = db.prepare('SELECT * FROM contact WHERE wxid=?').get('alice_id') as any;
    expect(row.last_seen).toBe(1800000000);
  });
});
