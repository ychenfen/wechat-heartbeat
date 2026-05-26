import type Database from 'better-sqlite3';
import { wxSessions } from './wx';

export async function syncContacts(db: Database.Database): Promise<number> {
  const sessions = await wxSessions(500);
  const privates = sessions.filter((s) => s.chat_type === 'private');

  const upsert = db.prepare(`
    INSERT INTO contact (wxid, display_name, first_seen, last_seen)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(wxid) DO UPDATE SET
      display_name = excluded.display_name,
      last_seen = MAX(contact.last_seen, excluded.last_seen)
  `);

  const tx = db.transaction(() => {
    for (const s of privates) {
      upsert.run(s.username, s.chat, s.timestamp, s.timestamp);
    }
  });
  tx();
  return privates.length;
}
