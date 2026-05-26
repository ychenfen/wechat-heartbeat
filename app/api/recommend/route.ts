import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { recommendContacts } from '@/lib/ai-tasks/recommend';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = heartDb();
  const picks = await recommendContacts(db);

  const hydrated = picks.map((p) => {
    const c = db.prepare(`SELECT id, display_name, last_seen FROM contact WHERE id=?`).get(p.contact_id) as any;
    return c ? { ...p, name: c.display_name, last_seen: c.last_seen } : null;
  }).filter(Boolean);

  return NextResponse.json({ ok: true, picks: hydrated });
}
