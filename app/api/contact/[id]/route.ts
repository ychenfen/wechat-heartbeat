import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cid = Number(id);
  const db = heartDb();

  const contact = db.prepare(`SELECT * FROM contact WHERE id=?`).get(cid);
  if (!contact) return NextResponse.json({ ok: false, error: 'not found' }, { status: 404 });

  const sessions = db.prepare(`
    SELECT s.id, s.started_at, s.ended_at, s.message_count, s.my_msg_ratio,
      s.ai_label, s.ai_emotion, s.ai_summary,
      (SELECT m.label FROM mark m WHERE m.source='user' AND m.target_type='session' AND m.target_id=s.id LIMIT 1) AS user_label
    FROM session s WHERE s.contact_id=? ORDER BY s.started_at DESC LIMIT 200
  `).all(cid);

  const events = db.prepare(`SELECT * FROM event WHERE contact_id=? ORDER BY occurred_at DESC`).all(cid);

  const monthly = db.prepare(`
    SELECT strftime('%Y-%m', datetime(started_at, 'unixepoch')) AS ym,
      SUM(CASE WHEN ai_label='nourish' THEN 1 ELSE 0 END) AS nourish,
      SUM(CASE WHEN ai_label='drain' THEN 1 ELSE 0 END) AS drain,
      SUM(CASE WHEN ai_label='neutral' THEN 1 ELSE 0 END) AS neutral,
      SUM(CASE WHEN ai_label='important' THEN 1 ELSE 0 END) AS important
    FROM session WHERE contact_id=?
    GROUP BY ym ORDER BY ym
  `).all(cid);

  return NextResponse.json({ ok: true, contact, sessions, events, monthly });
}
