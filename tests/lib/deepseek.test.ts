import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { callDeepSeek } from '@/lib/deepseek';

const Schema = z.object({ label: z.enum(['nourish', 'drain']), score: z.number() });

describe('callDeepSeek', () => {
  beforeEach(() => { process.env.DEEPSEEK_API_KEY = 'test'; });
  afterEach(() => { vi.restoreAllMocks(); });

  it('returns parsed object on success', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ label: 'nourish', score: 0.8 }) } }],
      }),
    }) as any;
    const r = await callDeepSeek({
      systemPrompt: 's', userPrompt: 'u', schema: Schema,
    });
    expect(r).toEqual({ label: 'nourish', score: 0.8 });
  });

  it('retries on schema failure up to maxRetries then returns null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"bad":true}' } }] }),
    }) as any;
    const r = await callDeepSeek({
      systemPrompt: 's', userPrompt: 'u', schema: Schema, maxRetries: 2,
    });
    expect(r).toBeNull();
    expect((global.fetch as any).mock.calls.length).toBe(2);
  });

  it('returns null on HTTP error after retries', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'err' }) as any;
    const r = await callDeepSeek({ systemPrompt: 's', userPrompt: 'u', schema: Schema, maxRetries: 1 });
    expect(r).toBeNull();
  });

  it('throws when DEEPSEEK_API_KEY missing', async () => {
    delete process.env.DEEPSEEK_API_KEY;
    await expect(callDeepSeek({ systemPrompt: 's', userPrompt: 'u', schema: Schema })).rejects.toThrow();
  });
});
