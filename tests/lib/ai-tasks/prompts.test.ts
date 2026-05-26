import { describe, it, expect } from 'vitest';
import { ScoreSchema, EventsSchema, RecommendSchema } from '@/lib/ai-tasks/prompts';

describe('AI schemas', () => {
  it('ScoreSchema accepts valid score', () => {
    expect(ScoreSchema.safeParse({
      label: 'nourish', emotion: 0.5, summary: 'x', reason: 'y',
    }).success).toBe(true);
  });
  it('ScoreSchema rejects bad label', () => {
    expect(ScoreSchema.safeParse({
      label: 'foo', emotion: 0.5, summary: 'x', reason: 'y',
    }).success).toBe(false);
  });
  it('EventsSchema accepts array', () => {
    expect(EventsSchema.safeParse({
      events: [{ occurred_at: 1, title: 't', description: 'd', source_session_id: null }],
    }).success).toBe(true);
  });
  it('RecommendSchema accepts 3-5 picks', () => {
    expect(RecommendSchema.safeParse({
      picks: [{ contact_id: 1, reason: 'r' }, { contact_id: 2, reason: 'r' }, { contact_id: 3, reason: 'r' }],
    }).success).toBe(true);
  });
});
