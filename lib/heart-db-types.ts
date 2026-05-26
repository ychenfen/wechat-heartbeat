export type MarkLabel = 'nourish' | 'drain' | 'skip' | 'important';
export type MarkSource = 'user' | 'ai';
export type MarkTargetType = 'session' | 'message';

export interface Contact { id: number; wxid: string; display_name: string; remark: string | null; archived: number; first_seen: number; last_seen: number; }
export interface Session { id: number; contact_id: number; started_at: number; ended_at: number; message_count: number; my_msg_ratio: number | null; ai_label: MarkLabel | null; ai_emotion: number | null; ai_summary: string | null; ai_score_raw: string | null; }
export interface Message { id: number; session_id: number; is_self: number; content: string; msg_type: string; sent_at: number; }
export interface Mark { id: number; target_type: MarkTargetType; target_id: number; label: MarkLabel; source: MarkSource; reason: string | null; created_at: number; }
export interface Event { id: number; contact_id: number; occurred_at: number; title: string; description: string | null; source_session_id: number | null; }
