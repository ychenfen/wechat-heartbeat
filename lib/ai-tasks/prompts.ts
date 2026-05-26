import { z } from 'zod';

export const ScoreSchema = z.object({
  label: z.enum(['nourish', 'drain', 'neutral', 'important']),
  emotion: z.number().min(-1).max(1),
  summary: z.string().max(60),
  reason: z.string().max(120),
});
export type ScoreOutput = z.infer<typeof ScoreSchema>;

export const EventsSchema = z.object({
  events: z.array(z.object({
    occurred_at: z.number(),
    title: z.string(),
    description: z.string().nullable(),
    source_session_id: z.number().nullable(),
  })).max(5),
});
export type EventsOutput = z.infer<typeof EventsSchema>;

export const RecommendSchema = z.object({
  picks: z.array(z.object({
    contact_id: z.number(),
    reason: z.string().max(80),
  })).min(0).max(5),
});
export type RecommendOutput = z.infer<typeof RecommendSchema>;

export const SCORE_SYSTEM_PROMPT = `你是一个私聊会话情感分析助手。判断一段对话对用户来说是"被滋养（nourish）"、"被消耗（drain）"、"中性（neutral）"还是"重要时刻（important）"。
- 滋养：对方在倾听、共情、支持你，或对话内容让你感到被理解、被看见
- 消耗：单方面输出、被索取、被否定、应付式互动、流于表面
- 中性：日常闲聊、信息交换，不强烈
- 重要：节点性对话（重大决定、告白、坏消息、纪念时刻）
情绪分 -1（极负）到 +1（极正）。
你必须返回 JSON：{ "label": ..., "emotion": ..., "summary": "<30字>", "reason": "<60字>" }`;

export const EVENTS_SYSTEM_PROMPT = `你是一个私聊关键事件抽取助手。从过去 30 天的会话中找出 0-3 个值得纪念的事件（重要节点、转折、约定、值得回看的时刻）。
返回 JSON: { "events": [{ "occurred_at": <unix ts>, "title": "<短标题>", "description": "<一段话>", "source_session_id": <session_id> }] }
没有就返回 { "events": [] }`;

export const RECOMMEND_SYSTEM_PROMPT = `你是一个私聊关系推荐助手。从候选联系人中选 3-5 个"今天值得看的人"。
判断依据：情感价值变化、未消化的强情感、久未联系的高滋养人。
不要选基于"互动量"的人。
返回 JSON: { "picks": [{ "contact_id": <id>, "reason": "<80字内>" }] }`;
