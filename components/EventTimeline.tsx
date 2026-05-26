export function EventTimeline(props: { events: Array<{ id: number; occurred_at: number; title: string; description: string | null }> }) {
  if (props.events.length === 0) {
    return <div className="text-sm text-gray-400">还没有 AI 提取的关键事件。</div>;
  }
  return (
    <ol className="border-l-2 border-rose-200 pl-4 space-y-4">
      {props.events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[22px] top-1 w-3 h-3 rounded-full bg-rose-400" />
          <div className="text-xs text-gray-400">{new Date(e.occurred_at * 1000).toLocaleDateString()}</div>
          <div className="text-sm font-medium">{e.title}</div>
          {e.description && <div className="text-xs text-gray-500 mt-1">{e.description}</div>}
        </li>
      ))}
    </ol>
  );
}
