import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { ScoreSchema, SCORE_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export async function scoreSession(db: Database.Database, sessionId: number): Promise<void> {
  const messages = db.prepare(`
    SELECT is_self, content, msg_type FROM message WHERE session_id=? ORDER BY sent_at
  `).all(sessionId) as Array<{ is_self: number; content: string; msg_type: string }>;
  if (messages.length === 0) return;

  const userMarks = db.prepare(
    `SELECT COUNT(*) c FROM mark WHERE source='user'`,
  ).get() as { c: number };
  let fewShot = '';
  if (userMarks.c >= HEART_CONFIG.REVERSE_LEARN_MIN_SAMPLES) {
    const samples = db.prepare(`
      SELECT m.label, s.ai_summary
      FROM mark m JOIN session s ON s.id = m.target_id
      WHERE m.source='user' AND m.target_type='session' AND s.ai_summary IS NOT NULL
      ORDER BY m.created_at DESC LIMIT ?
    `).all(HEART_CONFIG.REVERSE_LEARN_SAMPLE_K) as Array<{ label: string; ai_summary: string }>;
    if (samples.length) {
      fewShot = '\n\n## 用户校正样本（参考用户口味）\n' +
        samples.map((s) => `- "${s.ai_summary}" → ${s.label}`).join('\n');
    }
  }

  const userPrompt = `## 会话内容\n${messages.map((m) =>
    `${m.is_self ? '我' : '对方'}: ${m.content}`).join('\n')}${fewShot}`;

  const result = await callDeepSeek({
    systemPrompt: SCORE_SYSTEM_PROMPT,
    userPrompt,
    schema: ScoreSchema,
  });

  if (!result) return;

  const now = Math.floor(Date.now() / 1000);
  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE session SET ai_label=?, ai_emotion=?, ai_summary=?, ai_score_raw=? WHERE id=?
    `).run(result.label, result.emotion, result.summary, JSON.stringify(result), sessionId);
    db.prepare(`
      INSERT INTO mark (target_type, target_id, label, source, reason, created_at)
      VALUES ('session', ?, ?, 'ai', ?, ?)
    `).run(sessionId, result.label, result.reason, now);
  });
  tx();
}
