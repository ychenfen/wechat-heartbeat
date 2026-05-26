import type Database from 'better-sqlite3';
import type { MarkLabel, MarkTargetType } from './heart-db-types';

export function setUserMark(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
  label: MarkLabel,
): void {
  const now = Math.floor(Date.now() / 1000);
  db.prepare(`DELETE FROM mark WHERE source='user' AND target_type=? AND target_id=?`)
    .run(targetType, targetId);
  db.prepare(`
    INSERT INTO mark (target_type, target_id, label, source, created_at)
    VALUES (?, ?, ?, 'user', ?)
  `).run(targetType, targetId, label, now);
}

export function removeUserMark(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
): void {
  db.prepare(`DELETE FROM mark WHERE source='user' AND target_type=? AND target_id=?`)
    .run(targetType, targetId);
}

export function getEffectiveLabel(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
): MarkLabel | null {
  const userMark = db.prepare(
    `SELECT label FROM mark WHERE source='user' AND target_type=? AND target_id=? LIMIT 1`,
  ).get(targetType, targetId) as { label: MarkLabel } | undefined;
  if (userMark) return userMark.label;

  if (targetType === 'session') {
    const row = db.prepare(`SELECT ai_label FROM session WHERE id=?`).get(targetId) as
      { ai_label: MarkLabel | null } | undefined;
    return row?.ai_label ?? null;
  }
  return null;
}
