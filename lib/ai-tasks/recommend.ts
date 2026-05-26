import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { RecommendSchema, RECOMMEND_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export interface ContactSummary {
  contact_id: number;
  name: string;
  last_session_at: number;
  nourish_count: number;
  drain_count: number;
  recent_summaries: string[];
}

export async function recommendContacts(db: Database.Database): Promise<Array<{ contact_id: number; reason: string }>> {
  const now = Math.floor(Date.now() / 1000);
  const cutoff30 = now - 30 * 86400;

  const candidates = db.prepare(`
    SELECT c.id AS contact_id, c.display_name AS name,
      MAX(s.started_at) AS last_session_at,
      SUM(CASE WHEN s.ai_label='nourish' THEN 1 ELSE 0 END) AS nourish_count,
      SUM(CASE WHEN s.ai_label='drain' THEN 1 ELSE 0 END) AS drain_count
    FROM contact c
    JOIN session s ON s.contact_id = c.id
    WHERE s.started_at >= ?
    GROUP BY c.id
    ORDER BY MAX(s.started_at) DESC
    LIMIT ?
  `).all(cutoff30, HEART_CONFIG.RECOMMEND_CANDIDATE_TOPN) as ContactSummary[];

  if (candidates.length === 0) return [];

  for (const c of candidates) {
    const rows = db.prepare(`
      SELECT ai_summary FROM session WHERE contact_id=? AND ai_summary IS NOT NULL
      ORDER BY started_at DESC LIMIT 3
    `).all(c.contact_id) as Array<{ ai_summary: string }>;
    c.recent_summaries = rows.map((r) => r.ai_summary).filter(Boolean);
  }

  const userPrompt = `## 候选联系人（${candidates.length} 个）\n` +
    candidates.map((c) =>
      `- id=${c.contact_id}, name=${c.name}, 最近: ${c.last_session_at}, ` +
      `nourish=${c.nourish_count}, drain=${c.drain_count}, ` +
      `recent: ${c.recent_summaries.join(' | ')}`
    ).join('\n');

  const result = await callDeepSeek({
    systemPrompt: RECOMMEND_SYSTEM_PROMPT,
    userPrompt,
    schema: RecommendSchema,
  });
  return result?.picks ?? [];
}
