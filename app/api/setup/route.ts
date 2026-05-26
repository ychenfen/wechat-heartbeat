import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DATA_DIR, configStatus, writeConfig } from '@/lib/config-store';
import { wxAvailable, wxDaemonStatus } from '@/lib/wx';

export const dynamic = 'force-dynamic';

const SetupSchema = z.object({
  myNicknames: z.array(z.string()).default([]),
  privacyConfirmed: z.boolean(),
  setupCompleted: z.boolean().default(true),
});

export async function GET() {
  const [wxInstalled, daemon] = await Promise.all([wxAvailable(), wxDaemonStatus()]);
  const deepseekConfigured =
    !!process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY !== 'REDACTED_REPLACE_LOCALLY';
  return NextResponse.json({
    ok: true,
    ...configStatus(),
    dataDir: DATA_DIR,
    checks: {
      wxInstalled,
      wxDaemonRunning: daemon.running,
      wxDaemonPid: daemon.pid ?? null,
      deepseekConfigured,
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = SetupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.message }, { status: 400 });
  }
  const names = parsed.data.myNicknames.map((name) => name.trim()).filter(Boolean);
  const config = writeConfig({
    myNicknames: names,
    privacyConfirmed: parsed.data.privacyConfirmed,
    setupCompleted: parsed.data.setupCompleted,
  });
  return NextResponse.json({ ok: true, configured: true, config });
}
