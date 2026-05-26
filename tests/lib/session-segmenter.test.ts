import { describe, it, expect } from 'vitest';
import { segmentSessions } from '@/lib/session-segmenter';

describe('segmentSessions', () => {
  it('returns empty array for empty input', () => {
    expect(segmentSessions([])).toEqual([]);
  });

  it('groups messages within 4h gap into one session', () => {
    const t = 1700000000;
    const msgs = [
      { sent_at: t, is_self: 1 as 0 | 1 },
      { sent_at: t + 60, is_self: 0 as 0 | 1 },
      { sent_at: t + 120, is_self: 1 as 0 | 1 },
    ];
    const result = segmentSessions(msgs);
    expect(result).toHaveLength(1);
    expect(result[0].messageCount).toBe(3);
    expect(result[0].myMsgRatio).toBeCloseTo(2 / 3);
  });

  it('splits when gap > 4h', () => {
    const t = 1700000000;
    const fourHours = 4 * 3600;
    const msgs = [
      { sent_at: t, is_self: 1 as 0 | 1 },
      { sent_at: t + fourHours + 1, is_self: 0 as 0 | 1 },
    ];
    const result = segmentSessions(msgs);
    expect(result).toHaveLength(2);
  });

  it('uses configurable gap threshold', () => {
    const t = 1700000000;
    const msgs = [
      { sent_at: t, is_self: 1 as 0 | 1 },
      { sent_at: t + 100, is_self: 0 as 0 | 1 },
    ];
    const result = segmentSessions(msgs, { gapHours: 0.01 }); // 36s
    expect(result).toHaveLength(2);
  });
});
