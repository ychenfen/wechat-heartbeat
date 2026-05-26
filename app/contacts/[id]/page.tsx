'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { EmotionChart } from '@/components/EmotionChart';
import { EventTimeline } from '@/components/EventTimeline';

export default function ContactDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/contact/${id}`).then((r) => r.json()).then((j) => {
      if (j.ok) setData(j); else setErr(j.error);
    });
  }, [id]);

  if (err) return <div className="p-8 text-red-500">{err}</div>;
  if (!data) return <div className="p-8 text-gray-400">读取中…</div>;

  const totalN = data.sessions.filter((s: any) => (s.user_label ?? s.ai_label) === 'nourish').length;
  const totalD = data.sessions.filter((s: any) => (s.user_label ?? s.ai_label) === 'drain').length;

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-4xl mx-auto px-6 py-10">
        <Link href="/contacts" className="text-sm text-gray-500 mb-4 inline-block">← 联系人</Link>

        <h1 className="text-2xl font-light mb-1">{data.contact.display_name}</h1>
        <div className="text-sm text-gray-500 mb-8">
          🌱 {totalN} · 💧 {totalD} · 共 {data.sessions.length} 段会话
        </div>

        <section className="mb-10">
          <h2 className="text-lg mb-3">情绪曲线（月度聚合）</h2>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <EmotionChart monthly={data.monthly} />
          </div>
        </section>

        <section className="mb-10">
          <h2 className="text-lg mb-3">关键事件</h2>
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <EventTimeline events={data.events} />
          </div>
        </section>

        <section>
          <h2 className="text-lg mb-3">最近会话</h2>
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {data.sessions.slice(0, 50).map((s: any) => (
              <Link key={s.id} href={`/contacts/${id}/sessions/${s.id}`}
                className="block p-4 hover:bg-gray-50">
                <div className="text-xs text-gray-400">
                  {new Date(s.started_at * 1000).toLocaleString()} · {s.message_count} 条
                </div>
                <div className="text-sm mt-1">
                  {s.user_label ? <span className="font-medium">[已校正: {s.user_label}]</span>
                                 : s.ai_label ? <span className="opacity-60">[AI: {s.ai_label}]</span>
                                              : <span className="text-gray-400">[未评分]</span>}
                  {' '}{s.ai_summary ?? ''}
                </div>
              </Link>
            ))}
            {data.sessions.length === 0 && <div className="p-6 text-gray-400">还没有会话数据</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
