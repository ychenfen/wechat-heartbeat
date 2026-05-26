import { describe, it, expect } from 'vitest';
import { HEART_CONFIG } from '@/lib/config';

describe('HEART_CONFIG', () => {
  it('exposes all required thresholds', () => {
    expect(HEART_CONFIG.SESSION_GAP_HOURS).toBe(4);
    expect(HEART_CONFIG.REVERSE_LEARN_MIN_SAMPLES).toBe(50);
    expect(HEART_CONFIG.REVERSE_LEARN_SAMPLE_K).toBe(5);
    expect(HEART_CONFIG.NOTIFY_DORMANT_DAYS).toBe(14);
    expect(HEART_CONFIG.NOTIFY_DAILY_MAX).toBe(3);
    expect(HEART_CONFIG.RECOMMEND_CANDIDATE_TOPN).toBe(50);
    expect(HEART_CONFIG.IMPORTANT_EVENT_DAYS).toBe(30);
    expect(HEART_CONFIG.HIGH_NOURISH_THRESHOLD).toBe(3);
  });
});
