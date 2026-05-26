import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sid = Number(id);
  const db = heartDb();
  const session = db.prepare(`SELECT * FROM session WHERE id=?`).get(sid);
  if (!session) return NextResponse.json({ ok: false, error: 'not found' }, { status: 404 });
  const messages = db.prepare(`SELECT * FROM message WHERE session_id=? ORDER BY sent_at`).all(sid);
  const userMark = db.prepare(
    `SELECT label FROM mark WHERE source='user' AND target_type='session' AND target_id=?`,
  ).get(sid);
  return NextResponse.json({ ok: true, session, messages, userMark });
}
