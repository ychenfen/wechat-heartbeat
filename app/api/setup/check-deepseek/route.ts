import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ok = !!process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY !== 'REDACTED_REPLACE_LOCALLY';
  return NextResponse.json({ ok });
}
