import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET() {
  const db = heartDb();
  const totalContacts = (db.prepare(`SELECT COUNT(*) c FROM contact WHERE archived=0`).get() as any).c;
  const totalSessions = (db.prepare(`SELECT COUNT(*) c FROM session`).get() as any).c;
  const labelDist = db.prepare(`
    SELECT ai_label AS label, COUNT(*) AS count FROM session
    WHERE ai_label IS NOT NULL GROUP BY ai_label
  `).all();
  const last7daysSessions = (db.prepare(
    `SELECT COUNT(*) c FROM session WHERE started_at >= ?`,
  ).get(Math.floor(Date.now() / 1000) - 7 * 86400) as any).c;

  return NextResponse.json({
    ok: true,
    totals: { contacts: totalContacts, sessions: totalSessions, last7days: last7daysSessions },
    labelDist,
  });
}
