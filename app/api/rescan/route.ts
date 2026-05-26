import { NextRequest } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { syncContacts } from '@/lib/contact-loader';
import { loadHistoryForContact } from '@/lib/history-loader';
import { scoreSession } from '@/lib/ai-tasks/score';
import { extractEvents } from '@/lib/ai-tasks/events';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const { full = false } = (await req.json().catch(() => ({}))) as { full?: boolean };

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: any) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        const db = heartDb();
        send({ type: 'start' });

        const cnt = await syncContacts(db);
        send({ type: 'contacts_synced', count: cnt });

        const contacts = db.prepare(
          `SELECT id, wxid, display_name FROM contact ORDER BY last_seen DESC`,
        ).all() as Array<{ id: number; wxid: string; display_name: string }>;

        const myNames = process.env.WECHAT_RADAR_MY_NAMES ?? '';
        const days = full ? 365 : 7;
        const until = new Date().toISOString().slice(0, 10);
        const since = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);

        for (let i = 0; i < contacts.length; i++) {
          const c = contacts[i];
          send({ type: 'progress', done: i, total: contacts.length, current: c.display_name });
          try {
            await loadHistoryForContact(db, c.id, c.wxid, myNames, since, until);
          } catch (e) {
            send({ type: 'history_error', contact: c.display_name, error: String(e) });
          }
        }

        send({ type: 'ai_start' });
        const newSessions = db.prepare(`SELECT id FROM session WHERE ai_label IS NULL`).all() as Array<{ id: number }>;
        for (let i = 0; i < newSessions.length; i++) {
          send({ type: 'ai_score', done: i, total: newSessions.length });
          try {
            await scoreSession(db, newSessions[i].id);
          } catch (e) {
            send({ type: 'ai_score_error', session: newSessions[i].id, error: String(e) });
          }
        }

        send({ type: 'ai_events_start' });
        for (let i = 0; i < contacts.length; i++) {
          send({ type: 'ai_events', done: i, total: contacts.length });
          try {
            await extractEvents(db, contacts[i].id);
          } catch (e) {
            send({ type: 'ai_events_error', contact: contacts[i].display_name, error: String(e) });
          }
        }

        send({ type: 'done', contacts: contacts.length, sessions: newSessions.length });
        controller.close();
      } catch (e) {
        send({ type: 'fatal', error: String(e) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' },
  });
}
