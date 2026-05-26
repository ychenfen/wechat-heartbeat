import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { EventsSchema, EVENTS_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export async function extractEvents(db: Database.Database, contactId: number): Promise<void> {
  const cutoff = Math.floor(Date.now() / 1000) - HEART_CONFIG.IMPORTANT_EVENT_DAYS * 86400;
  const sessions = db.prepare(`
    SELECT s.id, s.started_at, s.ai_summary
    FROM session s WHERE s.contact_id=? AND s.started_at >= ?
    ORDER BY s.started_at DESC LIMIT 30
  `).all(contactId, cutoff) as Array<{ id: number; started_at: number; ai_summary: string | null }>;

  if (sessions.length === 0) return;

  const userPrompt = `## 联系人 ID ${contactId} 最近 30 天会话摘要\n` +
    sessions.map((s) => `[session ${s.id} @ ${s.started_at}] ${s.ai_summary ?? '(no summary)'}`).join('\n');

  const result = await callDeepSeek({
    systemPrompt: EVENTS_SYSTEM_PROMPT,
    userPrompt,
    schema: EventsSchema,
  });
  if (!result) return;

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM event WHERE contact_id=?').run(contactId);
    const ins = db.prepare(`
      INSERT INTO event (contact_id, occurred_at, title, description, source_session_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const e of result.events) {
      ins.run(contactId, e.occurred_at, e.title, e.description, e.source_session_id);
    }
  });
  tx();
}
