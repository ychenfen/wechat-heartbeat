import type Database from 'better-sqlite3';
import { wxHistory } from './wx';
import { segmentSessions } from './session-segmenter';

export async function loadHistoryForContact(
  db: Database.Database,
  contactId: number,
  wxid: string,
  myNamesCSV: string,
  since: string,
  until: string,
): Promise<{ sessions: number; messages: number }> {
  const myNames = new Set(myNamesCSV.split(',').map((s) => s.trim()).filter(Boolean));
  const messages = await wxHistory(wxid, since, until, 5000);

  const annotated = messages.map((m) => ({
    sent_at: m.timestamp,
    is_self: (myNames.has(m.sender) ? 1 : 0) as 0 | 1,
    content: m.content,
    msg_type: m.type ?? 'text',
  }));

  const groups = segmentSessions(annotated);

  const insertSession = db.prepare(`
    INSERT INTO session (contact_id, started_at, ended_at, message_count, my_msg_ratio)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertMessage = db.prepare(`
    INSERT INTO message (session_id, is_self, content, msg_type, sent_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  let sessionCount = 0, messageCount = 0;
  const tx = db.transaction(() => {
    for (const g of groups) {
      const r = insertSession.run(contactId, g.startedAt, g.endedAt, g.messageCount, g.myMsgRatio);
      const sid = Number(r.lastInsertRowid);
      sessionCount++;
      for (const m of g.messages as any[]) {
        insertMessage.run(sid, m.is_self, m.content, m.msg_type, m.sent_at);
        messageCount++;
      }
    }
  });
  tx();
  return { sessions: sessionCount, messages: messageCount };
}
