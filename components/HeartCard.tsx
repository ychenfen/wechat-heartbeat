import Link from 'next/link';

export function HeartCard(props: {
  contactId: number;
  name: string;
  reason: string;
  lastSeen: number;
}) {
  const days = Math.floor((Date.now() / 1000 - props.lastSeen) / 86400);
  return (
    <Link href={`/contacts/${props.contactId}`}
      className="block p-5 rounded-2xl bg-white border border-gray-200 hover:border-rose-300 hover:shadow-sm transition">
      <div className="flex items-center justify-between mb-2">
        <div className="text-lg font-medium">{props.name}</div>
        <div className="text-xs text-gray-400">
          {days === 0 ? '今天' : `${days} 天前`}
        </div>
      </div>
      <div className="text-sm text-gray-600 leading-relaxed">{props.reason}</div>
    </Link>
  );
}
