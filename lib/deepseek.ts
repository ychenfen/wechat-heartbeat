import type { ZodSchema } from 'zod';

const BASE_URL = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1';
const MODEL = 'deepseek-chat';

export interface CallOpts<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodSchema<T>;
  maxRetries?: number;
  temperature?: number;
}

export async function callDeepSeek<T>(opts: CallOpts<T>): Promise<T | null> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY not set. Edit .env.local.');

  const maxRetries = opts.maxRetries ?? 3;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: MODEL,
          temperature: opts.temperature ?? 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        lastErr = new Error(`DeepSeek HTTP ${res.status}: ${await res.text()}`);
        continue;
      }
      const body: any = await res.json();
      const content = body?.choices?.[0]?.message?.content ?? '';
      const parsed = JSON.parse(content);
      const result = opts.schema.safeParse(parsed);
      if (result.success) return result.data;
      lastErr = new Error(`Schema validation failed: ${result.error.message}`);
    } catch (e) {
      lastErr = e;
    }
  }
  console.error('DeepSeek call failed after retries:', lastErr);
  return null;
}
