'use client';
import { useEffect, useState } from 'react';
import { HeartCard } from '@/components/HeartCard';
import Link from 'next/link';

interface Pick { contact_id: number; name: string; reason: string; last_seen: number; }

export default function Home() {
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/recommend')
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) setErr(j.error ?? 'unknown');
        else setPicks(j.picks);
        setLoading(false);
      })
      .catch((e) => { setErr(String(e)); setLoading(false); });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      void Notification.requestPermission();
    }
    if (Notification.permission !== 'granted') return;
    fetch('/api/notify-check').then((r) => r.json()).then((j) => {
      if (!j.ok) return;
      j.dormantHighNourish.forEach((c: any) => {
        new Notification('久未联系', { body: `${c.display_name} 是你常感到温暖的人，14 天没说话了` });
      });
      j.newImportant.forEach((s: any) => {
        new Notification('重要时刻', { body: `和 ${s.display_name} 刚有一段被标为"重要"的对话` });
      });
    }).catch(() => {});
  }, []);

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <header className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-light text-gray-800">今日心电</h1>
          <nav className="flex gap-3 text-sm text-gray-500">
            <Link href="/contacts" className="hover:text-gray-800">联系人</Link>
            <Link href="/setup" className="hover:text-gray-800">设置</Link>
          </nav>
        </header>

        {loading && <div className="text-gray-400">读取中…</div>}
        {err && <div className="text-red-500">错误：{err}</div>}
        {picks && picks.length === 0 && (
          <div className="text-gray-500 leading-relaxed py-10">
            没有特别值得看的人。<br />
            <span className="text-sm">— 不打扰也是一种诚意。先点击右上角"联系人"看全部。</span>
          </div>
        )}
        {picks && picks.length > 0 && (
          <div className="space-y-4">
            {picks.map((p) => (
              <HeartCard key={p.contact_id} contactId={p.contact_id}
                name={p.name} reason={p.reason} lastSeen={p.last_seen} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
