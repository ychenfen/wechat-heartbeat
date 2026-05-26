import Link from 'next/link';

export function ContactRow(props: {
  id: number; name: string; lastSeen: number;
  sessionCount: number; nourish: number; drain: number;
}) {
  const days = Math.floor((Date.now() / 1000 - props.lastSeen) / 86400);
  return (
    <Link href={`/contacts/${props.id}`} className="grid grid-cols-12 items-center py-3 px-4 hover:bg-gray-50 rounded">
      <div className="col-span-4 font-medium">{props.name}</div>
      <div className="col-span-2 text-sm text-gray-500">{days}d</div>
      <div className="col-span-2 text-sm">{props.sessionCount} 段</div>
      <div className="col-span-2 text-sm text-green-600">🌱 {props.nourish}</div>
      <div className="col-span-2 text-sm text-blue-600">💧 {props.drain}</div>
    </Link>
  );
}
