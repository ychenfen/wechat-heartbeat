import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const sort = url.searchParams.get('sort') ?? 'recent'; // recent | nourish | drain

  const db = heartDb();
  let order = 'c.last_seen DESC';
  if (sort === 'nourish') {
    order = `(SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='nourish') DESC`;
  } else if (sort === 'drain') {
    order = `(SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='drain') DESC`;
  }

  const rows = db.prepare(`
    SELECT c.id, c.wxid, c.display_name, c.last_seen,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id) AS session_count,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='nourish') AS nourish,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='drain') AS drain
    FROM contact c
    WHERE c.archived = 0
    ORDER BY ${order}
    LIMIT 500
  `).all();

  return NextResponse.json({ ok: true, contacts: rows });
}
