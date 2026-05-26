import { HEART_CONFIG } from './config';

export interface SessionInput { sent_at: number; is_self: 0 | 1; }
export interface SessionGroup {
  startedAt: number;
  endedAt: number;
  messageCount: number;
  myMsgRatio: number;
  messages: SessionInput[];
}

export function segmentSessions(
  msgs: SessionInput[],
  opts: { gapHours?: number } = {},
): SessionGroup[] {
  if (msgs.length === 0) return [];
  const gapSec = (opts.gapHours ?? HEART_CONFIG.SESSION_GAP_HOURS) * 3600;
  const sorted = [...msgs].sort((a, b) => a.sent_at - b.sent_at);

  const groups: SessionGroup[] = [];
  let current: SessionInput[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].sent_at - sorted[i - 1].sent_at > gapSec) {
      groups.push(buildGroup(current));
      current = [sorted[i]];
    } else {
      current.push(sorted[i]);
    }
  }
  if (current.length) groups.push(buildGroup(current));
  return groups;
}

function buildGroup(msgs: SessionInput[]): SessionGroup {
  const myCount = msgs.filter((m) => m.is_self === 1).length;
  return {
    startedAt: msgs[0].sent_at,
    endedAt: msgs[msgs.length - 1].sent_at,
    messageCount: msgs.length,
    myMsgRatio: myCount / msgs.length,
    messages: msgs,
  };
}
