'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { MarkButtons } from '@/components/MarkButtons';

export default function SessionStream({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = use(params);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/session/${sid}`).then((r) => r.json()).then((j) => {
      if (j.ok) setData(j);
    });
  }, [sid]);

  if (!data) return <div className="p-8 text-gray-400">读取中…</div>;
  const userLabel = data.userMark?.label ?? null;

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-2xl mx-auto px-6 py-10">
        <Link href={`/contacts/${id}`} className="text-sm text-gray-500 inline-block mb-4">← 档案</Link>

        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
          <div className="text-xs text-gray-400 mb-2">
            {new Date(data.session.started_at * 1000).toLocaleString()} ·
            {' '}{data.session.message_count} 条
          </div>
          {data.session.ai_summary && (
            <div className="text-sm text-gray-600 mb-3 italic">"{data.session.ai_summary}"</div>
          )}
          <MarkButtons
            targetType="session"
            targetId={Number(sid)}
            initialLabel={userLabel}
            aiLabel={data.session.ai_label ?? null}
          />
        </div>

        <div className="space-y-2">
          {data.messages.map((m: any) => (
            <div key={m.id} className={`flex ${m.is_self ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${m.is_self
                  ? 'bg-rose-100 text-rose-900'
                  : 'bg-white border border-gray-200 text-gray-800'}`}>
                <div className="text-sm whitespace-pre-wrap break-words">{m.content}</div>
                <div className="text-[10px] text-gray-400 mt-1">
                  {new Date(m.sent_at * 1000).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
