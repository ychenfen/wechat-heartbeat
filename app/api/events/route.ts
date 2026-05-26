import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(req: NextRequest) {
  const cid = Number(new URL(req.url).searchParams.get('contact_id'));
  if (!cid) return NextResponse.json({ ok: false, error: 'contact_id required' }, { status: 400 });
  const db = heartDb();
  const rows = db.prepare(`SELECT * FROM event WHERE contact_id=? ORDER BY occurred_at DESC`).all(cid);
  return NextResponse.json({ ok: true, events: rows });
}
