'use client';
import { useEffect, useState } from 'react';
import { ContactRow } from '@/components/ContactRow';
import Link from 'next/link';

type Sort = 'recent' | 'nourish' | 'drain';

export default function ContactsPage() {
  const [contacts, setContacts] = useState<any[]>([]);
  const [sort, setSort] = useState<Sort>('recent');

  useEffect(() => {
    fetch(`/api/contacts?sort=${sort}`).then((r) => r.json()).then((j) => {
      if (j.ok) setContacts(j.contacts);
    });
  }, [sort]);

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-4xl mx-auto px-6 py-10">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-light">联系人</h1>
          <Link href="/" className="text-sm text-gray-500">← 返回首页</Link>
        </header>

        <div className="mb-4 flex gap-2 text-sm">
          {(['recent', 'nourish', 'drain'] as Sort[]).map((s) => (
            <button key={s} onClick={() => setSort(s)}
              className={`px-3 py-1 rounded border ${sort === s ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600'}`}>
              {s === 'recent' ? '最近' : s === 'nourish' ? '滋养排序' : '消耗排序'}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {contacts.map((c) => (
            <ContactRow key={c.id} id={c.id} name={c.display_name} lastSeen={c.last_seen}
              sessionCount={c.session_count} nourish={c.nourish} drain={c.drain} />
          ))}
          {contacts.length === 0 && (
            <div className="p-6 text-gray-400 text-sm">还没有数据，去首页点重扫。</div>
          )}
        </div>
      </div>
    </main>
  );
}
