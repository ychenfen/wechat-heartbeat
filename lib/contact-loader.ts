import type Database from 'better-sqlite3';
import { wxSessions } from './wx';

const SYSTEM_ACCOUNTS = new Set([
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
]);

function isRealPrivateContact(s: { chat_type: string; username: string }): boolean {
  if (s.chat_type !== 'private') return false;
  if (!s.username) return false;
  if (s.username.includes('@openim')) return false;
  if (s.username.includes('@platform')) return false;
  if (s.username.includes('@app')) return false;
  if (SYSTEM_ACCOUNTS.has(s.username)) return false;
  return true;
}

export async function syncContacts(db: Database.Database): Promise<number> {
  const sessions = await wxSessions(500);
  const privates = sessions.filter(isRealPrivateContact);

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
