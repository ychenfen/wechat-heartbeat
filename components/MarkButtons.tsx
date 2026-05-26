'use client';
import { useState } from 'react';

type Label = 'nourish' | 'drain' | 'skip' | 'important';

const LABELS: Array<{ key: Label; icon: string; text: string; color: string }> = [
  { key: 'nourish',   icon: '🌱', text: '滋养', color: 'bg-green-100 text-green-700 border-green-300' },
  { key: 'drain',     icon: '💧', text: '消耗', color: 'bg-blue-100 text-blue-700 border-blue-300' },
  { key: 'skip',      icon: '➡️', text: '跳过', color: 'bg-gray-100 text-gray-700 border-gray-300' },
  { key: 'important', icon: '⭐', text: '重要', color: 'bg-amber-100 text-amber-700 border-amber-300' },
];

export function MarkButtons(props: {
  targetType: 'session' | 'message';
  targetId: number;
  initialLabel: Label | null;
  aiLabel?: Label | null;
}) {
  const [label, setLabel] = useState<Label | null>(props.initialLabel);
  const [busy, setBusy] = useState(false);

  async function pick(next: Label) {
    setBusy(true);
    const newLabel = label === next ? null : next; // re-click cancels
    const res = await fetch('/api/mark', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ target_type: props.targetType, target_id: props.targetId, label: newLabel }),
    });
    if (res.ok) setLabel(newLabel);
    setBusy(false);
  }

  return (
    <div className="flex gap-2">
      {LABELS.map((l) => {
        const isUser = label === l.key;
        const isAi = !isUser && props.aiLabel === l.key;
        const cls = isUser ? l.color : isAi ? `${l.color} opacity-50` : 'bg-white text-gray-400 border-gray-200';
        return (
          <button
            key={l.key}
            disabled={busy}
            onClick={() => pick(l.key)}
            className={`px-3 py-1.5 rounded border text-sm flex items-center gap-1 transition ${cls}`}
            title={isAi ? 'AI 预测' : undefined}
          >
            <span>{l.icon}</span><span>{l.text}</span>
          </button>
        );
      })}
    </div>
  );
}
