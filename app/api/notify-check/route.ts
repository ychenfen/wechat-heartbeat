import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { HEART_CONFIG } from '@/lib/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = heartDb();
  const now = Math.floor(Date.now() / 1000);
  const dormantCutoff = now - HEART_CONFIG.NOTIFY_DORMANT_DAYS * 86400;

  const dormantHighNourish = db.prepare(`
    SELECT * FROM (
      SELECT c.id, c.display_name, c.last_seen,
        (SELECT COUNT(*) FROM mark m WHERE m.target_type='session'
           AND m.source='user' AND m.label='nourish'
           AND m.target_id IN (SELECT s.id FROM session s WHERE s.contact_id=c.id)) AS n_count
      FROM contact c
      WHERE c.archived=0 AND c.last_seen < ?
    ) WHERE n_count >= ?
    ORDER BY last_seen ASC
    LIMIT ?
  `).all(dormantCutoff, HEART_CONFIG.HIGH_NOURISH_THRESHOLD, HEART_CONFIG.NOTIFY_DAILY_MAX);

  const newImportant = db.prepare(`
    SELECT s.id, s.contact_id, c.display_name
    FROM session s JOIN contact c ON c.id=s.contact_id
    WHERE s.ai_label='important' AND s.started_at >= ?
    ORDER BY s.started_at DESC LIMIT ?
  `).all(now - 86400, HEART_CONFIG.NOTIFY_DAILY_MAX);

  return NextResponse.json({ ok: true, dormantHighNourish, newImportant });
}
