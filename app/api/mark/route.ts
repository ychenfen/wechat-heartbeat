import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { heartDb } from '@/lib/heart-db';
import { setUserMark, removeUserMark } from '@/lib/mark-service';

const Body = z.object({
  target_type: z.enum(['session', 'message']),
  target_id: z.number().int().positive(),
  label: z.enum(['nourish', 'drain', 'skip', 'important']).nullable(),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.message }, { status: 400 });
  const { target_type, target_id, label } = parsed.data;
  const db = heartDb();
  if (label === null) removeUserMark(db, target_type, target_id);
  else setUserMark(db, target_type, target_id, label);
  return NextResponse.json({ ok: true });
}
