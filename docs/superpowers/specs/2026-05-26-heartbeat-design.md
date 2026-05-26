---
title: 心电图（Heartbeat）— 私聊情感向改造设计
date: 2026-05-26
status: draft
supersedes: wechat-radar（同代码仓库内的群聊情报看板原型）
---

# 心电图（Heartbeat）

## 背景

`wechat-radar` 原本是面向群聊的本地情报看板：话题雷达、链接情报、群日报、@我聚合。它把"信息过载"当问题来解决。

私聊场景里，信息过载不是核心痛点 — 情感失焦才是。我们想在同一个 codebase 上做差异化改造，把项目从"群聊情报"转向"私聊情感镜面"：

- 帮用户看见**哪些关系在变温**
- 区分**有意义 vs 无意义的社交**（基于用户主观"被滋养 / 被消耗"判断）
- 标记**值得回看的对话片段**
- 提醒**该主动联系的人**

代号 "Heartbeat（心电图）"，与原 "Radar（雷达）" 对照：从信息扫描转向关系波形。

## 目标 / 非目标

### 目标

1. 一个本地的、围绕"人"组织的私聊情感工具
2. 系统先用 AI 给每段会话打一个初始标签（滋养 / 消耗 / 中性 / 重要），用户可以一键校正
3. 首页交给 AI 自主决定"今天值得看的 3-5 个人"，给出推荐理由
4. 单人档案能看到情绪曲线、关键事件时间线、滋养/消耗比例
5. 完整替换群聊页面，不保留双模式
6. 数据库与原 wechat-radar 物理隔离（heart.db vs radar.db）

### 非目标

- 不做账号体系、不做云同步、不做多用户
- 不做朋友圈、不做写入操作（不发消息、不加好友、不点赞）
- 不做 IM 主端替代（不是一个聊天客户端）
- 不做"信息流"或"推送通知中心"（不和微信通知争位置）
- 不做商业化、不做 SaaS

## 用户与使用场景

**单一用户**：项目所有者本人（macOS + WeChat 4.x）。

**典型场景 A — 早晨开机的 3 分钟**
打开首页，看到 AI 推荐的 3-5 个"今天值得看的人"，每张卡片一句话总结（"周二聊到压力，你回了 8 句但 ta 只回了 2 句"），可以一键决定要不要主动联系。

**典型场景 B — 周末复盘的 30 分钟**
进联系人列表，按"最近滋养度变化"排序，挑几个人深入档案，看情绪曲线、回顾被标记为"重要"的对话片段。

**典型场景 C — 即时校正**
随时点开一段会话，看到 AI 给的预测标签（半透明显示），点一下确认或翻转，校正样本反馈进下次 AI 判断。

## 信息架构

### 页面

| 路径 | 角色 |
|---|---|
| `/` | 今日心电首页 — AI 自主推荐的"值得看的 3-5 个人"插卡 |
| `/contacts` | 全部私聊联系人列表，多维排序 |
| `/contacts/[id]` | 单人档案 — 情绪曲线 / 关键事件 / 滋养消耗比 / 会话列表 |
| `/contacts/[id]/sessions/[sid]` | 单段会话流 + AI 预测标签 + 用户校正按钮 |
| `/setup` | 初始化（沿用，改文案） |

### 被砍掉的页面（与 wechat-radar 相比）

`/groups`, `/groups/[id]`, `/mentions`, `/topics`, `/links`, `/classify`, `/signals`, `/reports`, `/reports/groups`

### 复用的底层

- `/setup` + setup API（文案要改）
- 基础 API: daemon, dates, dbinfo, recover, rescan, search, sessions, new-messages, wx-image
- `lib/wx.ts`（wx-cli 封装层，已经修过 envelope 兼容）
- Next.js 16 + Tailwind 4 + better-sqlite3 + ECharts 整套技术栈

## 数据模型

新建独立 SQLite：`~/.heartbeat/heart.db`

```sql
CREATE TABLE contact (
  id            INTEGER PRIMARY KEY,
  wxid          TEXT UNIQUE NOT NULL,         -- 微信 ID
  display_name  TEXT NOT NULL,                 -- 当前显示名
  remark        TEXT,                          -- 备注
  archived      INTEGER DEFAULT 0,             -- 是否归档（不再关心）
  first_seen    INTEGER NOT NULL,              -- 第一次有消息的 unix ts
  last_seen     INTEGER NOT NULL               -- 最近一次消息 ts
);

CREATE TABLE session (
  id              INTEGER PRIMARY KEY,
  contact_id      INTEGER NOT NULL REFERENCES contact(id),
  started_at      INTEGER NOT NULL,
  ended_at        INTEGER NOT NULL,
  message_count   INTEGER NOT NULL,
  my_msg_ratio    REAL,                        -- 你的发言占比 0-1
  ai_label        TEXT,                        -- AI 预测: 'nourish'|'drain'|'neutral'|'important'
  ai_emotion      REAL,                        -- AI 情绪分 -1..+1
  ai_summary      TEXT,                        -- 一句话摘要
  ai_score_raw    TEXT                         -- AI 原始 JSON 输出，便于 debug
);
CREATE INDEX idx_session_contact_time ON session(contact_id, started_at DESC);

CREATE TABLE message (
  id           INTEGER PRIMARY KEY,
  session_id   INTEGER NOT NULL REFERENCES session(id),
  is_self      INTEGER NOT NULL,               -- 1 = 我发的
  content      TEXT NOT NULL,
  msg_type     TEXT NOT NULL,                  -- 'text'|'image'|'voice'|'video'|'emoji'|'link'|'file'
  sent_at      INTEGER NOT NULL
);
CREATE INDEX idx_message_session ON message(session_id, sent_at);

CREATE TABLE mark (
  id          INTEGER PRIMARY KEY,
  target_type TEXT NOT NULL,                   -- 'session' | 'message'
  target_id   INTEGER NOT NULL,
  label       TEXT NOT NULL,                   -- 'nourish'|'drain'|'skip'|'important'
  source      TEXT NOT NULL,                   -- 'user' | 'ai'
  reason      TEXT,                            -- AI 给出的理由 / 用户备注
  created_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX idx_mark_user_unique
  ON mark(target_type, target_id, label) WHERE source='user';

CREATE TABLE event (
  id          INTEGER PRIMARY KEY,
  contact_id  INTEGER NOT NULL REFERENCES contact(id),
  occurred_at INTEGER NOT NULL,
  title       TEXT NOT NULL,                   -- AI 抽取的事件标题
  description TEXT,
  source_session_id INTEGER REFERENCES session(id)
);
CREATE INDEX idx_event_contact_time ON event(contact_id, occurred_at);
```

**字段决策说明**

- `session` 表预留 AI 字段（`ai_label/ai_emotion/ai_summary`）— AI 跑过的就有值，跑失败的为 null（兜底显示原始数据）
- `mark` 表区分 `source=user` 和 `source=ai`，用户校正会覆盖 AI 的标，但 AI 历史保留在 `ai_score_raw`
- 单一会话有且仅有一个 `user` 标签（unique index 保证），AI 标签不限
- 不冗余存储 wx-cli 已有的元数据 — message 表只存解出来的内容，wxid 等通过 contact 关联

## AI 服务层（lib/deepseek.ts）

### 客户端封装

```ts
// 配置
const apiKey = process.env.DEEPSEEK_API_KEY;
const baseURL = 'https://api.deepseek.com/v1';
const model = 'deepseek-chat';

// 通用调用：带 retry、JSON schema 校验、token 计数
async function callDeepSeek<T>(opts: {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodSchema<T>;
  maxRetries?: number;
}): Promise<T>;
```

- API key **仅从环境变量读取**，启动时缺失则报错
- `.env.local` 模板写 `DEEPSEEK_API_KEY=REDACTED_REPLACE_LOCALLY`，用户本地手动替换
- 失败时返回 null，上层兜底 — 不让 AI 故障阻塞 UI

### 三个核心任务

**1. 会话打分（每次 rescan 后批跑）**

输入：一段会话的所有消息 + 双方角色（你 / 对方）
输出：
```json
{
  "label": "nourish | drain | neutral | important",
  "emotion": -1.0..1.0,
  "summary": "一句话，<30 字",
  "reason": "为什么这么判断，<60 字"
}
```

提示工程要点：
- 系统 prompt 明确"被滋养/被消耗"的定义（结合用户校正的 few-shot）
- 用户校正满 50 个后启用 few-shot（拿最近 5 个用户校正样本注入）

**关于 `mark` 表与 `session.ai_label` 的关系**

- `session.ai_label` 存当前 AI 判定的标签（覆盖式更新，每次 rescan 后会变）
- `mark` 表存历史：AI 每次跑出的判定都新增一行 `source='ai'`，用户每次校正新增一行 `source='user'`
- UI 显示规则：优先看 `mark` 里最新的 `user` 行；无 user 标则显示 `session.ai_label`
- 这是双写设计，写入路径在 `lib/ai-tasks/score.ts` 内同步完成，不靠数据库触发器


**2. 关键事件抽取（每次 rescan 后批跑）**

输入：单人最近 30 天会话
输出：0-3 个关键事件，每个含日期、标题、描述、来源 session_id

**3. 首页推荐（每次打开首页时跑）**

输入：候选联系人的近期摘要数据（不含原始消息文本，只发统计 + AI 摘要）
输出：3-5 个推荐 + 理由

候选人选取规则（在发给 AI 之前，本地预筛 top 50）：
1. 最近 30 天有过 ≥ 1 段会话的所有联系人（先剔掉死联系人）
2. 其中按以下三个分数加权排序，取前 50：
   - 互动新鲜度（最近一次会话距今的倒数）
   - 历史滋养累积（`mark` 表 `source=user OR source=ai` 的 nourish 数）
   - 情感波动度（最近 7 天 `ai_emotion` 方差）
3. 加权之后的 50 个候选人摘要一次性发给 AI，让 AI 做最终选择

提示工程要点：
- 显式让 AI 知道"不要推荐基于互动量，要基于情感价值"
- 提供候选人摘要时附带"历史 user 校正样本"，让 AI 知道用户的口味偏好

### token 预算

按 deepseek-chat 输入 0.27 元 / 1M、输出 1.1 元 / 1M 估算：

| 任务 | 单次 token | 单次成本 |
|---|---|---|
| 会话打分（avg 1500 in + 200 out） | 1700 | ~0.001 元 |
| 关键事件抽取（avg 3000 in + 500 out） | 3500 | ~0.002 元 |
| 首页推荐（avg 4000 in + 800 out） | 4800 | ~0.003 元 |

首次全量 rescan（假设 200 联系人 × 5 段会话）≈ 1000 段会话 × 0.001 = 1 元左右。可接受。

无上限，按用户决策不卡。

## 反向学习

不训本地模型，纯 prompt 工程：

1. 用户每次校正一个会话标签 → 写入 `mark` 表（source=user）
2. 校正 ≥ 50 个后，每次"会话打分"任务在 system prompt 里注入最近 5 个 user 校正样本作为 few-shot
3. few-shot 选取策略：优先选与待打分会话特征相近的（同联系人 / 同时长 / 同消息密度）
4. 不做样本权重、不做 A/B、不做 evaluation — 首版相信 prompt 工程，效果差再迭代

## 主动提醒

- 用浏览器 `Notification API`（不引第三方推送服务）
- 触发条件：
  - 久未联系（≥14 天）的高滋养型联系人（user 标记 nourish ≥ 3 次）
  - 新会话被 AI 打成 `important`
- 触发频率：每天最多 3 条，避免麻木
- 用户可在设置里全关

## 隐私权衡（明确接受）

- 私聊原始文本会被发送到 DeepSeek API
- 不做脱敏处理（用户明确选择）
- 不做本地大模型（用户明确放弃）
- `~/.heartbeat/heart.db` 仅本机，不上传
- `.env.local` 在 `.gitignore`，API key 不入仓库
- `setup` 页面需要新增一段明确告知用户聊天内容会发往 DeepSeek，需勾确认

## 工程风险（明确接受）

1. **AI 输出格式漂移** — 用 Zod schema 校验 + 3 次 retry + 兜底 null
2. **rescan 时长** — 首次跑全量 AI 处理预计 10-30 分钟，需要进度条 SSE 流
3. **token 消耗** — 无上限按用户决策，但 UI 显示累计 token 使用
4. **schema 一次定型** — 已经把可能扩展的字段（ai_score_raw 存 JSON）预留出来
5. **DeepSeek 限流 / 宕机** — 兜底显示原始数据，AI 字段为空，UI 不崩

## 涉及代码改动总览

### 删除

```
app/classify/
app/groups/
app/links/
app/mentions/
app/reports/
app/signals/
app/topics/
app/api/ai-classify/
app/api/group/
app/api/group-tags/
app/api/groups/
app/api/mentions/
app/api/message-links/
app/api/topics/
components/ 里所有 Group*/Topic*/Mention*/Link* 组件
lib/ 里相关聚合逻辑
```

### 改造

```
app/page.tsx                    — 今日心电首页
app/setup/                      — 新增隐私告知 + DeepSeek key 检查
app/api/stats/                  — 关系统计
app/api/rescan/                 — 私聊筛选 + 触发 AI 批处理
app/api/setup/                  — 配置项扩展
lib/ 里 wechat-radar 的数据库 schema、聚合逻辑 — 全替换
```

### 新增

```
app/contacts/
app/contacts/[id]/
app/contacts/[id]/sessions/[sid]/
app/api/contacts/
app/api/contact/[id]/
app/api/mark/
app/api/events/
app/api/recommend/              — 首页推荐（调用 AI）
lib/deepseek.ts                 — DeepSeek 客户端
lib/heart-db.ts                 — heart.db schema + 迁移
lib/ai-tasks/                   — 三个 AI 任务（打分 / 事件 / 推荐）
lib/session-segmenter.ts        — 会话切分逻辑
.env.local（模板，不入仓库）   — DEEPSEEK_API_KEY=REDACTED_REPLACE_LOCALLY
```

## 关于 README 和 README 引用

- `README.md` 整体重写，定位换成心电图
- 保留 wechat-radar 的免责声明 / 隐私 / 安全章节，新增 AI 数据上云告知
- 与原项目的关系：在 README 顶部明确"本仓库基于 wechat-radar 改造为私聊情感工具"

## 配置项（集中管理，避免散落在各处的 magic number）

新增 `lib/config.ts`，所有阈值集中维护：

```ts
export const HEART_CONFIG = {
  SESSION_GAP_HOURS: 4,              // 会话切分间隔阈值（默认 4 小时）
  REVERSE_LEARN_MIN_SAMPLES: 50,     // 启用 few-shot 的最少 user 校正数
  REVERSE_LEARN_SAMPLE_K: 5,         // 注入到 prompt 的 few-shot 数量
  NOTIFY_DORMANT_DAYS: 14,           // 久未联系的天数阈值
  NOTIFY_DAILY_MAX: 3,               // 每天最多通知数
  RECOMMEND_CANDIDATE_TOPN: 50,      // 首页推荐预筛后送给 AI 的候选数
  IMPORTANT_EVENT_DAYS: 30,          // 关键事件抽取的回溯窗口
  HIGH_NOURISH_THRESHOLD: 3,         // 标为"高滋养型"的最少 user nourish 数
} as const;
```

所有功能模块从这里读，不在代码里写 magic number。

## 待定事项（implementation 阶段再决定）

- 是否需要 Sidebar 导航 vs 纯路由跳转
- 关键事件 AI 抽取的触发频率（每次 rescan vs 每日一次）
- 重要消息收藏的 UI 形态（长按 vs 右键 vs 单击 emoji 按钮）
- 配置项是否需要在 UI 里暴露给用户调（首版可以只用代码默认值）

## 决策清单（已经讨论过的取舍）

| 决策点 | 选择 | 理由 |
|---|---|---|
| 个人工具 vs 产品 | 个人工具 | 用户明确 |
| 群聊保留 vs 替换 | 完全替换 | 用户明确，YAGNI |
| 数据库共用 vs 独立 | 独立 heart.db | schema 全新，避免污染 |
| 打分粒度 | 会话 | 单条太细，单人太粗 |
| AI 自动 + 用户校正 vs 纯用户 | AI 自动 + 校正 | 用户明确，降低使用负担 |
| 分批 vs 一次性 | 一次性铺开 | 用户明确接受调试代价 |
| 隐私 vs AI 能力 | 全发 DeepSeek | 用户明确接受数据上云 |
| token 上限 | 不设 | 用户明确 |
| 反向学习 | prompt few-shot，不训模型 | 数据量决定，复杂度可控 |
| 主动提醒 | 浏览器 Notification | 不引第三方 |
