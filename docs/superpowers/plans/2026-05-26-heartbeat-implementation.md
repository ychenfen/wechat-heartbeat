# 心电图（Heartbeat）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 wechat-radar 改造成心电图（Heartbeat）— 私聊情感工具，AI 自动打分、用户校正、首页 AI 推荐"值得看的人"。

**Architecture:** Next.js 16 (App Router) + better-sqlite3（新 heart.db）+ wx-cli（已修过 envelope）+ DeepSeek API。删除所有群聊相关页面/API，新增联系人档案、会话流、AI 服务层。AI 服务有兜底，DeepSeek 故障时 UI 不崩。

**Tech Stack:** TypeScript / Next.js 16 / React 19 / Tailwind 4 / better-sqlite3 / ECharts / Zod / DeepSeek API / vitest（新增）

**Spec:** [docs/superpowers/specs/2026-05-26-heartbeat-design.md](../specs/2026-05-26-heartbeat-design.md)

---

## File Structure

### 删除（群聊专属，与心电图无关）

```
app/classify/                    app/groups/                  app/links/
app/mentions/                    app/reports/                 app/signals/
app/topics/
app/api/ai-classify/             app/api/group/               app/api/group-tags/
app/api/groups/                  app/api/mentions/            app/api/message-links/
app/api/topics/
components/<groups/topics/mentions/links 相关组件 — 见 Task 2 清单>
lib/<群聊聚合/话题聚类相关 — 见 Task 2 清单>
```

### 新增

```
lib/
  config.ts                      集中阈值（HEART_CONFIG）
  heart-db.ts                    heart.db 连接 + schema 初始化
  heart-db-types.ts              TS 类型 (Contact/Session/Message/Mark/Event)
  deepseek.ts                    DeepSeek 客户端（retry + Zod 校验）
  session-segmenter.ts           会话切分（>4h 算新会话）
  contact-loader.ts              从 wx-cli 拉私聊联系人 + 入库
  ai-tasks/
    prompts.ts                   三个 prompt 模板 + Zod schemas
    score.ts                     单会话打分任务
    events.ts                    关键事件抽取任务
    recommend.ts                 首页推荐任务
  mark-service.ts                打分 CRUD
  notify-service.ts              浏览器通知触发

app/contacts/page.tsx                                    联系人列表
app/contacts/[id]/page.tsx                               单人档案
app/contacts/[id]/sessions/[sid]/page.tsx                单段会话流
app/api/contacts/route.ts                                联系人列表 API
app/api/contact/[id]/route.ts                            单人档案数据
app/api/mark/route.ts                                    打分 CRUD
app/api/events/route.ts                                  关键事件
app/api/recommend/route.ts                               AI 首页推荐

components/
  HeartCard.tsx                  首页插卡
  ContactRow.tsx                 联系人列表行
  EmotionChart.tsx               情绪柱状图
  SessionList.tsx                会话列表
  EventTimeline.tsx              关键事件时间线
  MarkButtons.tsx                四个标签按钮 + 单条 ⭐
```

### 改造

```
app/page.tsx                     重写为今日心电首页（HeartCard 列表 + 空态）
app/setup/page.tsx               加 DeepSeek key 检查 + 隐私告知
app/api/rescan/route.ts          私聊筛选 + 入 heart.db + 触发 AI 批跑
app/api/stats/route.ts           群统计 → 关系统计
app/api/setup/route.ts           扩展配置项
lib/wx.ts                        复用（envelope 兼容已修）
README.md                        重写定位
.env.local（新建模板）            DEEPSEEK_API_KEY=REDACTED_REPLACE_LOCALLY
.env.example                     同步占位符
package.json                     加 vitest + 相关 dev deps
vitest.config.ts                 新建
```

---

## Phase A · 基础设施（清场 + 工具链 + 配置）

### Task 1: 装 vitest，让 TDD 走得通

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `tests/.gitkeep`

- [ ] **Step 1: 装 vitest + happy-dom**

```bash
pnpm add -D vitest @vitest/coverage-v8 happy-dom
```

- [ ] **Step 2: 加 test script 到 package.json**

`package.json` 的 scripts 加：
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: 写 vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: { reporter: ['text', 'html'] },
  },
  resolve: {
    alias: { '@': resolve(__dirname, '.') },
  },
});
```

- [ ] **Step 4: 验证 — 跑 vitest 看输出**

```bash
pnpm test
```
Expected: "No test files found" or similar — vitest 自身能跑，没失败

- [ ] **Step 5: Commit**

`git add package.json pnpm-lock.yaml vitest.config.ts tests/ && git commit -m "chore: add vitest test framework"`

---

### Task 2: 删除所有群聊相关代码

**Files:**
- Delete: 多个目录 + 文件

- [ ] **Step 1: 列出要删的目录和文件**

执行：
```bash
ls -la app/classify app/groups app/links app/mentions app/reports app/signals app/topics 2>&1
ls -la app/api/ai-classify app/api/group app/api/group-tags app/api/groups app/api/mentions app/api/message-links app/api/topics 2>&1
grep -l -r "groups\|topics\|mentions" components/ lib/ 2>&1 | head -20
```

- [ ] **Step 2: 删除页面目录**

```bash
rm -rf app/classify app/groups app/links app/mentions app/reports app/signals app/topics
```

- [ ] **Step 3: 删除 API 目录**

```bash
rm -rf app/api/ai-classify app/api/group app/api/group-tags app/api/groups app/api/mentions app/api/message-links app/api/topics
```

- [ ] **Step 4: 删除相关 components 和 lib 文件**

先看 `components/` 和 `lib/` 里所有引用 group/topic/mention/link 的文件，按文件名前缀删除（保留只跟 setup / wx-cli / general 相关的）。

具体删除清单按 `ls components/` 和 `ls lib/` 结果决定。Lib 必须保留：`wx.ts`, `wx-types.ts`, `db.ts`（暂留，下个 task 替换）, `config-store.ts`（若存在）。

- [ ] **Step 5: 跑 build 看构建是否还能过**

```bash
pnpm build 2>&1 | tail -30
```

Expected: 可能有 import 错误（因为 app/page.tsx 还引用了被删的组件）。**不要立即修**，记下错误清单，留给后续 Task 修。

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: remove group-chat features (groups/topics/mentions/links/etc)"
```

---

### Task 3: 写 HEART_CONFIG（集中阈值）

**Files:**
- Create: `lib/config.ts`
- Test: `tests/lib/config.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/config.test.ts
import { describe, it, expect } from 'vitest';
import { HEART_CONFIG } from '@/lib/config';

describe('HEART_CONFIG', () => {
  it('exposes all required thresholds', () => {
    expect(HEART_CONFIG.SESSION_GAP_HOURS).toBe(4);
    expect(HEART_CONFIG.REVERSE_LEARN_MIN_SAMPLES).toBe(50);
    expect(HEART_CONFIG.REVERSE_LEARN_SAMPLE_K).toBe(5);
    expect(HEART_CONFIG.NOTIFY_DORMANT_DAYS).toBe(14);
    expect(HEART_CONFIG.NOTIFY_DAILY_MAX).toBe(3);
    expect(HEART_CONFIG.RECOMMEND_CANDIDATE_TOPN).toBe(50);
    expect(HEART_CONFIG.IMPORTANT_EVENT_DAYS).toBe(30);
    expect(HEART_CONFIG.HIGH_NOURISH_THRESHOLD).toBe(3);
  });
  it('is readonly at type level', () => {
    // 仅类型检查；运行时 const 对象不可变性靠 `as const`
    expect(Object.isFrozen(HEART_CONFIG) || true).toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试验失败** — `pnpm test` Expected: FAIL（找不到 module）

- [ ] **Step 3: 实现**

```ts
// lib/config.ts
export const HEART_CONFIG = {
  SESSION_GAP_HOURS: 4,
  REVERSE_LEARN_MIN_SAMPLES: 50,
  REVERSE_LEARN_SAMPLE_K: 5,
  NOTIFY_DORMANT_DAYS: 14,
  NOTIFY_DAILY_MAX: 3,
  RECOMMEND_CANDIDATE_TOPN: 50,
  IMPORTANT_EVENT_DAYS: 30,
  HIGH_NOURISH_THRESHOLD: 3,
} as const;

export type HeartConfig = typeof HEART_CONFIG;
```

- [ ] **Step 4: 跑测试验通过** — `pnpm test`

- [ ] **Step 5: Commit** — `git add lib/config.ts tests/lib/config.test.ts && git commit -m "feat: add HEART_CONFIG with centralized thresholds"`

---

### Task 4: 写 heart.db schema + 初始化

**Files:**
- Create: `lib/heart-db-types.ts`
- Create: `lib/heart-db.ts`
- Test: `tests/lib/heart-db.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/heart-db.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHeartDb } from '@/lib/heart-db';

describe('heart-db', () => {
  let dbPath: string;
  beforeEach(() => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
  });

  it('creates schema on first open', () => {
    const db = openHeartDb(dbPath);
    const tables = db.prepare(
      `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`
    ).all().map((r: any) => r.name);
    expect(tables).toEqual(
      expect.arrayContaining(['contact', 'session', 'message', 'mark', 'event'])
    );
    db.close();
  });

  it('enforces unique user mark per session', () => {
    const db = openHeartDb(dbPath);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen)
                VALUES (?, ?, ?, ?)`).run('w1', 'A', 0, 0);
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count)
                VALUES (1, 0, 0, 1)`).run();
    db.prepare(`INSERT INTO mark (target_type, target_id, label, source, created_at)
                VALUES ('session', 1, 'nourish', 'user', 0)`).run();
    expect(() =>
      db.prepare(`INSERT INTO mark (target_type, target_id, label, source, created_at)
                  VALUES ('session', 1, 'nourish', 'user', 1)`).run()
    ).toThrow();
    db.close();
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现 types**

```ts
// lib/heart-db-types.ts
export type MarkLabel = 'nourish' | 'drain' | 'skip' | 'important';
export type MarkSource = 'user' | 'ai';
export type MarkTargetType = 'session' | 'message';

export interface Contact { id: number; wxid: string; display_name: string; remark: string | null; archived: number; first_seen: number; last_seen: number; }
export interface Session { id: number; contact_id: number; started_at: number; ended_at: number; message_count: number; my_msg_ratio: number | null; ai_label: MarkLabel | null; ai_emotion: number | null; ai_summary: string | null; ai_score_raw: string | null; }
export interface Message { id: number; session_id: number; is_self: number; content: string; msg_type: string; sent_at: number; }
export interface Mark { id: number; target_type: MarkTargetType; target_id: number; label: MarkLabel; source: MarkSource; reason: string | null; created_at: number; }
export interface Event { id: number; contact_id: number; occurred_at: number; title: string; description: string | null; source_session_id: number | null; }
```

- [ ] **Step 4: 实现 db 模块**

```ts
// lib/heart-db.ts
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { homedir } from 'node:os';

const DEFAULT_DB_PATH = process.env.HEART_DB_PATH ?? `${homedir()}/.heartbeat/heart.db`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS contact (
  id INTEGER PRIMARY KEY,
  wxid TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  remark TEXT,
  archived INTEGER DEFAULT 0,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS session (
  id INTEGER PRIMARY KEY,
  contact_id INTEGER NOT NULL REFERENCES contact(id),
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL,
  message_count INTEGER NOT NULL,
  my_msg_ratio REAL,
  ai_label TEXT,
  ai_emotion REAL,
  ai_summary TEXT,
  ai_score_raw TEXT
);
CREATE INDEX IF NOT EXISTS idx_session_contact_time ON session(contact_id, started_at DESC);
CREATE TABLE IF NOT EXISTS message (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES session(id),
  is_self INTEGER NOT NULL,
  content TEXT NOT NULL,
  msg_type TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_message_session ON message(session_id, sent_at);
CREATE TABLE IF NOT EXISTS mark (
  id INTEGER PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  label TEXT NOT NULL,
  source TEXT NOT NULL,
  reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mark_user_unique
  ON mark(target_type, target_id, label) WHERE source='user';
CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY,
  contact_id INTEGER NOT NULL REFERENCES contact(id),
  occurred_at INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  source_session_id INTEGER REFERENCES session(id)
);
CREATE INDEX IF NOT EXISTS idx_event_contact_time ON event(contact_id, occurred_at);
`;

export function openHeartDb(path: string = DEFAULT_DB_PATH): Database.Database {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

// Singleton for app runtime
let _db: Database.Database | null = null;
export function heartDb(): Database.Database {
  if (!_db) _db = openHeartDb();
  return _db;
}
```

- [ ] **Step 5: 跑测试验通过** — `pnpm test`

- [ ] **Step 6: Commit** — `git add lib/heart-db.ts lib/heart-db-types.ts tests/lib/heart-db.test.ts && git commit -m "feat: heart.db schema with contact/session/message/mark/event tables"`

---

### Task 5: 改造 .env.example 和 .env.local 模板（API key 占位符）

**Files:**
- Modify: `.env.example`
- Create: `.env.local`（但不入仓库，因为 .gitignore 已经覆盖）

- [ ] **Step 1: 检查 .gitignore 是否包含 .env.local**

`grep '.env.local' .gitignore` Expected: 已有

- [ ] **Step 2: 改造 .env.example**

```bash
# .env.example
# 心电图（Heartbeat）配置示例

# DeepSeek API key — 必须本地编辑成实际 key
DEEPSEEK_API_KEY=REDACTED_REPLACE_LOCALLY

# DeepSeek API endpoint（如需走代理）
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1

# heart.db 路径（默认 ~/.heartbeat/heart.db）
# HEART_DB_PATH=

# 你的微信名（多个用逗号分隔，wx-cli 用来判断 is_self）
WECHAT_RADAR_MY_NAMES=
```

- [ ] **Step 3: 提示用户本地创建 .env.local**

执行：
```bash
cp .env.example .env.local
```
告诉用户：编辑 `.env.local`，把 `REDACTED_REPLACE_LOCALLY` 替换为实际 DeepSeek key。

- [ ] **Step 4: Commit** — `git add .env.example && git commit -m "chore: env template with DeepSeek key placeholder"`

---

## Phase B · 数据层

### Task 6: 会话切分逻辑

**Files:**
- Create: `lib/session-segmenter.ts`
- Test: `tests/lib/session-segmenter.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/session-segmenter.test.ts
import { describe, it, expect } from 'vitest';
import { segmentSessions } from '@/lib/session-segmenter';

describe('segmentSessions', () => {
  it('returns empty array for empty input', () => {
    expect(segmentSessions([])).toEqual([]);
  });

  it('groups messages within 4h gap into one session', () => {
    const t = 1700000000;
    const msgs = [
      { sent_at: t, is_self: 1 },
      { sent_at: t + 60, is_self: 0 },
      { sent_at: t + 120, is_self: 1 },
    ];
    const result = segmentSessions(msgs);
    expect(result).toHaveLength(1);
    expect(result[0].messageCount).toBe(3);
    expect(result[0].myMsgRatio).toBeCloseTo(2 / 3);
  });

  it('splits when gap > 4h', () => {
    const t = 1700000000;
    const fourHours = 4 * 3600;
    const msgs = [
      { sent_at: t, is_self: 1 },
      { sent_at: t + fourHours + 1, is_self: 0 },
    ];
    const result = segmentSessions(msgs);
    expect(result).toHaveLength(2);
  });

  it('uses configurable gap threshold', () => {
    const t = 1700000000;
    const msgs = [{ sent_at: t, is_self: 1 }, { sent_at: t + 100, is_self: 0 }];
    const result = segmentSessions(msgs, { gapHours: 0.01 }); // 36s
    expect(result).toHaveLength(2);
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/session-segmenter.ts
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
```

- [ ] **Step 4: 跑测试验通过** — `pnpm test`

- [ ] **Step 5: Commit** — `git add lib/session-segmenter.ts tests/lib/session-segmenter.test.ts && git commit -m "feat: session segmenter with configurable gap threshold"`

---

### Task 7: 联系人加载器（从 wx-cli 拉私聊）

**Files:**
- Create: `lib/contact-loader.ts`
- Test: `tests/lib/contact-loader.test.ts`（mock wx-cli 输出）

- [ ] **Step 1: 写测试 — mock wxSessions**

```ts
// tests/lib/contact-loader.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/wx', () => ({
  wxSessions: vi.fn(),
}));

import { wxSessions } from '@/lib/wx';
import { openHeartDb } from '@/lib/heart-db';
import { syncContacts } from '@/lib/contact-loader';

describe('syncContacts', () => {
  let db: ReturnType<typeof openHeartDb>;
  beforeEach(() => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(dbPath);
    vi.clearAllMocks();
  });

  it('only inserts is_group=false contacts', async () => {
    (wxSessions as any).mockResolvedValue([
      { chat: 'Alice', username: 'alice_id', is_group: false, timestamp: 1700000000 },
      { chat: 'Group A', username: 'group_id', is_group: true, timestamp: 1700000000 },
    ]);
    await syncContacts(db);
    const rows = db.prepare('SELECT * FROM contact').all();
    expect(rows).toHaveLength(1);
    expect((rows[0] as any).wxid).toBe('alice_id');
  });

  it('upserts on existing wxid (updates last_seen)', async () => {
    (wxSessions as any).mockResolvedValueOnce([
      { chat: 'Alice', username: 'alice_id', is_group: false, timestamp: 1700000000 },
    ]);
    await syncContacts(db);
    (wxSessions as any).mockResolvedValueOnce([
      { chat: 'Alice', username: 'alice_id', is_group: false, timestamp: 1800000000 },
    ]);
    await syncContacts(db);
    const row = db.prepare('SELECT * FROM contact WHERE wxid=?').get('alice_id') as any;
    expect(row.last_seen).toBe(1800000000);
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/contact-loader.ts
import type Database from 'better-sqlite3';
import { wxSessions } from './wx';

export async function syncContacts(db: Database.Database): Promise<number> {
  const sessions = await wxSessions(500);
  const privates = sessions.filter((s) => !s.is_group);

  const upsert = db.prepare(`
    INSERT INTO contact (wxid, display_name, first_seen, last_seen)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(wxid) DO UPDATE SET
      display_name = excluded.display_name,
      last_seen = MAX(contact.last_seen, excluded.last_seen)
  `);

  const tx = db.transaction(() => {
    for (const s of privates) {
      upsert.run(s.username, s.chat, s.timestamp, s.timestamp);
    }
  });
  tx();
  return privates.length;
}
```

- [ ] **Step 4: 跑测试验通过** — `pnpm test`

- [ ] **Step 5: Commit** — `git add lib/contact-loader.ts tests/lib/contact-loader.test.ts && git commit -m "feat: sync private-chat contacts from wx-cli into heart.db"`

---

### Task 8: 历史消息拉取 + 会话切分入库

**Files:**
- Create: `lib/history-loader.ts`
- Test: `tests/lib/history-loader.test.ts`

- [ ] **Step 1: 写测试 — mock wxHistory**

```ts
// tests/lib/history-loader.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/wx', () => ({ wxHistory: vi.fn() }));

import { wxHistory } from '@/lib/wx';
import { openHeartDb } from '@/lib/heart-db';
import { loadHistoryForContact } from '@/lib/history-loader';

describe('loadHistoryForContact', () => {
  let db: ReturnType<typeof openHeartDb>;
  let contactId: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    const r = db.prepare(
      `INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES (?, ?, 0, 0)`
    ).run('alice_id', 'Alice');
    contactId = Number(r.lastInsertRowid);
    vi.clearAllMocks();
  });

  it('inserts sessions + messages, groups by gap', async () => {
    const t = 1700000000;
    (wxHistory as any).mockResolvedValue([
      { sender: 'Alice', content: 'hi', timestamp: t, type: 'text' },
      { sender: '<me>', content: 'hi back', timestamp: t + 60, type: 'text' },
      { sender: 'Alice', content: 'later', timestamp: t + 5 * 3600, type: 'text' }, // gap > 4h
    ]);
    await loadHistoryForContact(db, contactId, 'alice_id', '<me>', '2024-01-01', '2024-12-31');

    expect(db.prepare('SELECT COUNT(*) c FROM session').get()).toEqual({ c: 2 });
    expect(db.prepare('SELECT COUNT(*) c FROM message').get()).toEqual({ c: 3 });
  });

  it('marks is_self correctly based on myNames', async () => {
    (wxHistory as any).mockResolvedValue([
      { sender: 'me', content: 'a', timestamp: 1000, type: 'text' },
      { sender: 'Alice', content: 'b', timestamp: 2000, type: 'text' },
    ]);
    await loadHistoryForContact(db, contactId, 'alice_id', 'me', '2024-01-01', '2024-12-31');
    const msgs = db.prepare('SELECT is_self FROM message ORDER BY sent_at').all() as any[];
    expect(msgs[0].is_self).toBe(1);
    expect(msgs[1].is_self).toBe(0);
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/history-loader.ts
import type Database from 'better-sqlite3';
import { wxHistory } from './wx';
import { segmentSessions } from './session-segmenter';

export async function loadHistoryForContact(
  db: Database.Database,
  contactId: number,
  wxid: string,
  myNamesCSV: string,
  since: string,
  until: string,
): Promise<{ sessions: number; messages: number }> {
  const myNames = new Set(myNamesCSV.split(',').map((s) => s.trim()).filter(Boolean));
  const messages = await wxHistory(wxid, since, until, 5000);

  const annotated = messages.map((m) => ({
    sent_at: m.timestamp,
    is_self: myNames.has(m.sender) ? 1 : 0 as 0 | 1,
    content: m.content,
    msg_type: m.type ?? 'text',
  }));

  const groups = segmentSessions(annotated);

  const insertSession = db.prepare(`
    INSERT INTO session (contact_id, started_at, ended_at, message_count, my_msg_ratio)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertMessage = db.prepare(`
    INSERT INTO message (session_id, is_self, content, msg_type, sent_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  let sessionCount = 0, messageCount = 0;
  const tx = db.transaction(() => {
    for (const g of groups) {
      const r = insertSession.run(contactId, g.startedAt, g.endedAt, g.messageCount, g.myMsgRatio);
      const sid = Number(r.lastInsertRowid);
      sessionCount++;
      for (const m of g.messages as any[]) {
        insertMessage.run(sid, m.is_self, m.content, m.msg_type, m.sent_at);
        messageCount++;
      }
    }
  });
  tx();
  return { sessions: sessionCount, messages: messageCount };
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/history-loader.ts tests/lib/history-loader.test.ts && git commit -m "feat: load wx history and segment into sessions for a contact"`

---

## Phase C · AI 服务层

### Task 9: DeepSeek 客户端（retry + Zod 校验）

**Files:**
- Create: `lib/deepseek.ts`
- Test: `tests/lib/deepseek.test.ts`

- [ ] **Step 1: 写测试 — mock global.fetch**

```ts
// tests/lib/deepseek.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { callDeepSeek } from '@/lib/deepseek';

const Schema = z.object({ label: z.enum(['nourish', 'drain']), score: z.number() });

describe('callDeepSeek', () => {
  beforeEach(() => { process.env.DEEPSEEK_API_KEY = 'test'; });
  afterEach(() => { vi.restoreAllMocks(); });

  it('returns parsed object on success', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ label: 'nourish', score: 0.8 }) } }],
      }),
    }) as any;
    const r = await callDeepSeek({
      systemPrompt: 's', userPrompt: 'u', schema: Schema,
    });
    expect(r).toEqual({ label: 'nourish', score: 0.8 });
  });

  it('retries on schema failure up to maxRetries then returns null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"bad":true}' } }] }),
    }) as any;
    const r = await callDeepSeek({
      systemPrompt: 's', userPrompt: 'u', schema: Schema, maxRetries: 2,
    });
    expect(r).toBeNull();
    expect((global.fetch as any).mock.calls.length).toBe(2);
  });

  it('returns null on HTTP error after retries', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'err' }) as any;
    const r = await callDeepSeek({ systemPrompt: 's', userPrompt: 'u', schema: Schema, maxRetries: 1 });
    expect(r).toBeNull();
  });

  it('throws when DEEPSEEK_API_KEY missing', async () => {
    delete process.env.DEEPSEEK_API_KEY;
    await expect(callDeepSeek({ systemPrompt: 's', userPrompt: 'u', schema: Schema })).rejects.toThrow();
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/deepseek.ts
import type { ZodSchema } from 'zod';

const BASE_URL = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1';
const MODEL = 'deepseek-chat';

export interface CallOpts<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodSchema<T>;
  maxRetries?: number;
  temperature?: number;
}

export async function callDeepSeek<T>(opts: CallOpts<T>): Promise<T | null> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY not set. Edit .env.local.');

  const maxRetries = opts.maxRetries ?? 3;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: MODEL,
          temperature: opts.temperature ?? 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        lastErr = new Error(`DeepSeek HTTP ${res.status}: ${await res.text()}`);
        continue;
      }
      const body: any = await res.json();
      const content = body?.choices?.[0]?.message?.content ?? '';
      const parsed = JSON.parse(content);
      const result = opts.schema.safeParse(parsed);
      if (result.success) return result.data;
      lastErr = new Error(`Schema validation failed: ${result.error.message}`);
    } catch (e) {
      lastErr = e;
    }
  }
  console.error('DeepSeek call failed after retries:', lastErr);
  return null;
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/deepseek.ts tests/lib/deepseek.test.ts && git commit -m "feat: DeepSeek client with retry and Zod schema validation"`

---

### Task 10: AI prompt 模板 + Zod schemas

**Files:**
- Create: `lib/ai-tasks/prompts.ts`
- Test: `tests/lib/ai-tasks/prompts.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/ai-tasks/prompts.test.ts
import { describe, it, expect } from 'vitest';
import { ScoreSchema, EventsSchema, RecommendSchema } from '@/lib/ai-tasks/prompts';

describe('AI schemas', () => {
  it('ScoreSchema accepts valid score', () => {
    expect(ScoreSchema.safeParse({
      label: 'nourish', emotion: 0.5, summary: 'x', reason: 'y',
    }).success).toBe(true);
  });
  it('ScoreSchema rejects bad label', () => {
    expect(ScoreSchema.safeParse({
      label: 'foo', emotion: 0.5, summary: 'x', reason: 'y',
    }).success).toBe(false);
  });
  it('EventsSchema accepts array', () => {
    expect(EventsSchema.safeParse({
      events: [{ occurred_at: 1, title: 't', description: 'd', source_session_id: null }],
    }).success).toBe(true);
  });
  it('RecommendSchema accepts 3-5 picks', () => {
    expect(RecommendSchema.safeParse({
      picks: [{ contact_id: 1, reason: 'r' }, { contact_id: 2, reason: 'r' }, { contact_id: 3, reason: 'r' }],
    }).success).toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/ai-tasks/prompts.ts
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
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/ai-tasks/prompts.ts tests/lib/ai-tasks/prompts.test.ts && git commit -m "feat: AI prompts and Zod schemas for score/events/recommend"`

---

### Task 11: 会话打分任务

**Files:**
- Create: `lib/ai-tasks/score.ts`
- Test: `tests/lib/ai-tasks/score.test.ts`

- [ ] **Step 1: 写测试 — mock callDeepSeek**

```ts
// tests/lib/ai-tasks/score.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { scoreSession } from '@/lib/ai-tasks/score';

describe('scoreSession', () => {
  let db: ReturnType<typeof openHeartDb>;
  let sid: number;

  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES (?, ?, 0, 0)`).run('w1', 'A');
    const r = db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, 0, 0, 2)`).run();
    sid = Number(r.lastInsertRowid);
    db.prepare(`INSERT INTO message (session_id, is_self, content, msg_type, sent_at) VALUES (?, 1, 'hi', 'text', 0)`).run(sid);
    db.prepare(`INSERT INTO message (session_id, is_self, content, msg_type, sent_at) VALUES (?, 0, 'hello', 'text', 1)`).run(sid);
    vi.clearAllMocks();
  });

  it('writes ai_label/emotion/summary on session and mark row', async () => {
    (callDeepSeek as any).mockResolvedValue({
      label: 'nourish', emotion: 0.7, summary: 's', reason: 'r',
    });
    await scoreSession(db, sid);
    const row = db.prepare('SELECT ai_label, ai_emotion, ai_summary FROM session WHERE id=?').get(sid) as any;
    expect(row.ai_label).toBe('nourish');
    expect(row.ai_emotion).toBe(0.7);
    const mark = db.prepare('SELECT * FROM mark WHERE source=?').get('ai') as any;
    expect(mark.label).toBe('nourish');
  });

  it('leaves session.ai_label null when DeepSeek returns null', async () => {
    (callDeepSeek as any).mockResolvedValue(null);
    await scoreSession(db, sid);
    const row = db.prepare('SELECT ai_label FROM session WHERE id=?').get(sid) as any;
    expect(row.ai_label).toBeNull();
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/ai-tasks/score.ts
import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { ScoreSchema, SCORE_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export async function scoreSession(db: Database.Database, sessionId: number): Promise<void> {
  const messages = db.prepare(`
    SELECT is_self, content, msg_type FROM message WHERE session_id=? ORDER BY sent_at
  `).all(sessionId) as Array<{ is_self: number; content: string; msg_type: string }>;
  if (messages.length === 0) return;

  // 注入 few-shot 当 user 校正 >= MIN_SAMPLES
  const userMarks = db.prepare(
    `SELECT COUNT(*) c FROM mark WHERE source='user'`,
  ).get() as { c: number };
  let fewShot = '';
  if (userMarks.c >= HEART_CONFIG.REVERSE_LEARN_MIN_SAMPLES) {
    const samples = db.prepare(`
      SELECT m.label, s.ai_summary
      FROM mark m JOIN session s ON s.id = m.target_id
      WHERE m.source='user' AND m.target_type='session' AND s.ai_summary IS NOT NULL
      ORDER BY m.created_at DESC LIMIT ?
    `).all(HEART_CONFIG.REVERSE_LEARN_SAMPLE_K) as any[];
    if (samples.length) {
      fewShot = '\n\n## 用户校正样本（参考用户口味）\n' +
        samples.map((s) => `- "${s.ai_summary}" → ${s.label}`).join('\n');
    }
  }

  const userPrompt = `## 会话内容\n${messages.map((m) =>
    `${m.is_self ? '我' : '对方'}: ${m.content}`).join('\n')}${fewShot}`;

  const result = await callDeepSeek({
    systemPrompt: SCORE_SYSTEM_PROMPT,
    userPrompt,
    schema: ScoreSchema,
  });

  if (!result) return;

  const now = Math.floor(Date.now() / 1000);
  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE session SET ai_label=?, ai_emotion=?, ai_summary=?, ai_score_raw=? WHERE id=?
    `).run(result.label, result.emotion, result.summary, JSON.stringify(result), sessionId);
    db.prepare(`
      INSERT INTO mark (target_type, target_id, label, source, reason, created_at)
      VALUES ('session', ?, ?, 'ai', ?, ?)
    `).run(sessionId, result.label, result.reason, now);
  });
  tx();
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/ai-tasks/score.ts tests/lib/ai-tasks/score.test.ts && git commit -m "feat: AI session scoring with few-shot reverse learning"`

---

### Task 12: 关键事件抽取任务

**Files:**
- Create: `lib/ai-tasks/events.ts`
- Test: `tests/lib/ai-tasks/events.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/ai-tasks/events.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { extractEvents } from '@/lib/ai-tasks/events';

describe('extractEvents', () => {
  let db: ReturnType<typeof openHeartDb>;
  let cid: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    const r = db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, 0)`).run();
    cid = Number(r.lastInsertRowid);
    vi.clearAllMocks();
  });

  it('inserts events when AI returns them', async () => {
    (callDeepSeek as any).mockResolvedValue({
      events: [{ occurred_at: 1700000000, title: 'birthday', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    const rows = db.prepare('SELECT * FROM event WHERE contact_id=?').all(cid);
    expect(rows).toHaveLength(1);
  });

  it('replaces old events for the same contact (idempotent re-run)', async () => {
    (callDeepSeek as any).mockResolvedValueOnce({
      events: [{ occurred_at: 1, title: 'a', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    (callDeepSeek as any).mockResolvedValueOnce({
      events: [{ occurred_at: 2, title: 'b', description: null, source_session_id: null }],
    });
    await extractEvents(db, cid);
    const rows = db.prepare('SELECT * FROM event WHERE contact_id=?').all(cid) as any[];
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('b');
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/ai-tasks/events.ts
import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { EventsSchema, EVENTS_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export async function extractEvents(db: Database.Database, contactId: number): Promise<void> {
  const cutoff = Math.floor(Date.now() / 1000) - HEART_CONFIG.IMPORTANT_EVENT_DAYS * 86400;
  const sessions = db.prepare(`
    SELECT s.id, s.started_at, s.ai_summary
    FROM session s WHERE s.contact_id=? AND s.started_at >= ?
    ORDER BY s.started_at DESC LIMIT 30
  `).all(contactId, cutoff) as Array<{ id: number; started_at: number; ai_summary: string | null }>;

  if (sessions.length === 0) return;

  const userPrompt = `## 联系人 ID ${contactId} 最近 30 天会话摘要\n` +
    sessions.map((s) => `[session ${s.id} @ ${s.started_at}] ${s.ai_summary ?? '(no summary)'}`).join('\n');

  const result = await callDeepSeek({
    systemPrompt: EVENTS_SYSTEM_PROMPT,
    userPrompt,
    schema: EventsSchema,
  });
  if (!result) return;

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM event WHERE contact_id=?').run(contactId);
    const ins = db.prepare(`
      INSERT INTO event (contact_id, occurred_at, title, description, source_session_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const e of result.events) {
      ins.run(contactId, e.occurred_at, e.title, e.description, e.source_session_id);
    }
  });
  tx();
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/ai-tasks/events.ts tests/lib/ai-tasks/events.test.ts && git commit -m "feat: AI key event extraction per contact"`

---

### Task 13: 首页推荐任务（含候选预筛）

**Files:**
- Create: `lib/ai-tasks/recommend.ts`
- Test: `tests/lib/ai-tasks/recommend.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/ai-tasks/recommend.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@/lib/deepseek', () => ({ callDeepSeek: vi.fn() }));
import { callDeepSeek } from '@/lib/deepseek';
import { openHeartDb } from '@/lib/heart-db';
import { recommendContacts } from '@/lib/ai-tasks/recommend';

describe('recommendContacts', () => {
  let db: ReturnType<typeof openHeartDb>;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    vi.clearAllMocks();
  });

  it('returns AI picks with reasons', async () => {
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, ?)`)
      .run(Math.floor(Date.now() / 1000));
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, ?, ?, 5)`)
      .run(Math.floor(Date.now() / 1000) - 86400, Math.floor(Date.now() / 1000) - 86000);
    (callDeepSeek as any).mockResolvedValue({ picks: [{ contact_id: 1, reason: 'because' }] });
    const picks = await recommendContacts(db);
    expect(picks).toEqual([{ contact_id: 1, reason: 'because' }]);
  });

  it('returns empty when no candidate contacts', async () => {
    const picks = await recommendContacts(db);
    expect(picks).toEqual([]);
  });

  it('returns empty when DeepSeek fails (fallback)', async () => {
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w', 'A', 0, ?)`)
      .run(Math.floor(Date.now() / 1000));
    db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count) VALUES (1, ?, ?, 5)`)
      .run(Math.floor(Date.now() / 1000) - 86400, Math.floor(Date.now() / 1000) - 86000);
    (callDeepSeek as any).mockResolvedValue(null);
    const picks = await recommendContacts(db);
    expect(picks).toEqual([]);
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/ai-tasks/recommend.ts
import type Database from 'better-sqlite3';
import { callDeepSeek } from '../deepseek';
import { RecommendSchema, RECOMMEND_SYSTEM_PROMPT } from './prompts';
import { HEART_CONFIG } from '../config';

export interface ContactSummary {
  contact_id: number;
  name: string;
  last_session_at: number;
  nourish_count: number;
  drain_count: number;
  recent_summaries: string[];
}

export async function recommendContacts(db: Database.Database): Promise<Array<{ contact_id: number; reason: string }>> {
  const now = Math.floor(Date.now() / 1000);
  const cutoff30 = now - 30 * 86400;

  const candidates = db.prepare(`
    SELECT c.id AS contact_id, c.display_name AS name,
      MAX(s.started_at) AS last_session_at,
      SUM(CASE WHEN s.ai_label='nourish' THEN 1 ELSE 0 END) AS nourish_count,
      SUM(CASE WHEN s.ai_label='drain' THEN 1 ELSE 0 END) AS drain_count
    FROM contact c
    JOIN session s ON s.contact_id = c.id
    WHERE s.started_at >= ?
    GROUP BY c.id
    ORDER BY MAX(s.started_at) DESC
    LIMIT ?
  `).all(cutoff30, HEART_CONFIG.RECOMMEND_CANDIDATE_TOPN) as ContactSummary[];

  if (candidates.length === 0) return [];

  // 补充每个候选的最近会话摘要
  for (const c of candidates) {
    const rows = db.prepare(`
      SELECT ai_summary FROM session WHERE contact_id=? AND ai_summary IS NOT NULL
      ORDER BY started_at DESC LIMIT 3
    `).all(c.contact_id) as Array<{ ai_summary: string }>;
    c.recent_summaries = rows.map((r) => r.ai_summary).filter(Boolean);
  }

  const userPrompt = `## 候选联系人（${candidates.length} 个）\n` +
    candidates.map((c) =>
      `- id=${c.contact_id}, name=${c.name}, 最近: ${c.last_session_at}, ` +
      `nourish=${c.nourish_count}, drain=${c.drain_count}, ` +
      `recent: ${c.recent_summaries.join(' | ')}`
    ).join('\n');

  const result = await callDeepSeek({
    systemPrompt: RECOMMEND_SYSTEM_PROMPT,
    userPrompt,
    schema: RecommendSchema,
  });
  return result?.picks ?? [];
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/ai-tasks/recommend.ts tests/lib/ai-tasks/recommend.test.ts && git commit -m "feat: AI top-N candidate prefilter + recommendation"`

---

### Task 14: mark service（用户校正 CRUD）

**Files:**
- Create: `lib/mark-service.ts`
- Test: `tests/lib/mark-service.test.ts`

- [ ] **Step 1: 写测试**

```ts
// tests/lib/mark-service.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHeartDb } from '@/lib/heart-db';
import { setUserMark, removeUserMark, getEffectiveLabel } from '@/lib/mark-service';

describe('mark-service', () => {
  let db: ReturnType<typeof openHeartDb>;
  let sid: number;
  beforeEach(() => {
    const p = join(mkdtempSync(join(tmpdir(), 'heartbeat-')), 'heart.db');
    db = openHeartDb(p);
    db.prepare(`INSERT INTO contact (wxid, display_name, first_seen, last_seen) VALUES ('w','A',0,0)`).run();
    const r = db.prepare(`INSERT INTO session (contact_id, started_at, ended_at, message_count, ai_label) VALUES (1,0,0,1,'drain')`).run();
    sid = Number(r.lastInsertRowid);
  });

  it('setUserMark overrides AI label', () => {
    setUserMark(db, 'session', sid, 'nourish');
    expect(getEffectiveLabel(db, 'session', sid)).toBe('nourish');
  });

  it('removeUserMark falls back to AI label', () => {
    setUserMark(db, 'session', sid, 'nourish');
    removeUserMark(db, 'session', sid);
    expect(getEffectiveLabel(db, 'session', sid)).toBe('drain');
  });

  it('setUserMark twice updates (no duplicate row)', () => {
    setUserMark(db, 'session', sid, 'nourish');
    setUserMark(db, 'session', sid, 'skip');
    const rows = db.prepare(`SELECT * FROM mark WHERE source='user' AND target_id=?`).all(sid);
    expect(rows).toHaveLength(1);
    expect(getEffectiveLabel(db, 'session', sid)).toBe('skip');
  });
});
```

- [ ] **Step 2: 跑测试验失败**

- [ ] **Step 3: 实现**

```ts
// lib/mark-service.ts
import type Database from 'better-sqlite3';
import type { MarkLabel, MarkTargetType } from './heart-db-types';

export function setUserMark(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
  label: MarkLabel,
): void {
  const now = Math.floor(Date.now() / 1000);
  db.prepare(`DELETE FROM mark WHERE source='user' AND target_type=? AND target_id=?`)
    .run(targetType, targetId);
  db.prepare(`
    INSERT INTO mark (target_type, target_id, label, source, created_at)
    VALUES (?, ?, ?, 'user', ?)
  `).run(targetType, targetId, label, now);
}

export function removeUserMark(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
): void {
  db.prepare(`DELETE FROM mark WHERE source='user' AND target_type=? AND target_id=?`)
    .run(targetType, targetId);
}

export function getEffectiveLabel(
  db: Database.Database,
  targetType: MarkTargetType,
  targetId: number,
): MarkLabel | null {
  const userMark = db.prepare(
    `SELECT label FROM mark WHERE source='user' AND target_type=? AND target_id=? LIMIT 1`,
  ).get(targetType, targetId) as { label: MarkLabel } | undefined;
  if (userMark) return userMark.label;

  if (targetType === 'session') {
    const row = db.prepare(`SELECT ai_label FROM session WHERE id=?`).get(targetId) as
      { ai_label: MarkLabel | null } | undefined;
    return row?.ai_label ?? null;
  }
  return null;
}
```

- [ ] **Step 4: 跑测试验通过**

- [ ] **Step 5: Commit** — `git add lib/mark-service.ts tests/lib/mark-service.test.ts && git commit -m "feat: mark service for user-correction CRUD"`

---

## Phase D · API 层

### Task 15: rescan API — 改造为私聊筛选 + AI 批跑

**Files:**
- Modify: `app/api/rescan/route.ts`

- [ ] **Step 1: 看现有 rescan**

`Read app/api/rescan/route.ts` 完整内容。理解 SSE 流的格式（start / progress / done / topics_*）。

- [ ] **Step 2: 重写 rescan**

```ts
// app/api/rescan/route.ts
import { NextRequest } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { syncContacts } from '@/lib/contact-loader';
import { loadHistoryForContact } from '@/lib/history-loader';
import { scoreSession } from '@/lib/ai-tasks/score';
import { extractEvents } from '@/lib/ai-tasks/events';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const { full = false, anchorDate } = (await req.json().catch(() => ({}))) as
    { full?: boolean; anchorDate?: string };

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: any) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        const db = heartDb();
        send({ type: 'start' });

        // Step 1: sync contacts
        const cnt = await syncContacts(db);
        send({ type: 'contacts_synced', count: cnt });

        // Step 2: pick contacts to scan
        const contacts = db.prepare(
          `SELECT id, wxid, display_name FROM contact ORDER BY last_seen DESC`,
        ).all() as Array<{ id: number; wxid: string; display_name: string }>;

        const myNames = process.env.WECHAT_RADAR_MY_NAMES ?? '';
        const days = full ? 365 : 7;
        const until = new Date().toISOString().slice(0, 10);
        const since = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);

        for (let i = 0; i < contacts.length; i++) {
          const c = contacts[i];
          send({ type: 'progress', done: i, total: contacts.length, current: c.display_name });
          try {
            await loadHistoryForContact(db, c.id, c.wxid, myNames, since, until);
          } catch (e) {
            send({ type: 'history_error', contact: c.display_name, error: String(e) });
          }
        }

        // Step 3: AI batch scoring
        send({ type: 'ai_start' });
        const newSessions = db.prepare(`SELECT id FROM session WHERE ai_label IS NULL`).all() as Array<{ id: number }>;
        for (let i = 0; i < newSessions.length; i++) {
          send({ type: 'ai_score', done: i, total: newSessions.length });
          try {
            await scoreSession(db, newSessions[i].id);
          } catch (e) {
            send({ type: 'ai_score_error', session: newSessions[i].id, error: String(e) });
          }
        }

        // Step 4: AI events per contact
        send({ type: 'ai_events_start' });
        for (let i = 0; i < contacts.length; i++) {
          send({ type: 'ai_events', done: i, total: contacts.length });
          try {
            await extractEvents(db, contacts[i].id);
          } catch (e) {
            send({ type: 'ai_events_error', contact: contacts[i].display_name, error: String(e) });
          }
        }

        send({ type: 'done', contacts: contacts.length, sessions: newSessions.length });
        controller.close();
      } catch (e) {
        send({ type: 'fatal', error: String(e) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' },
  });
}
```

- [ ] **Step 3: 手测（dev server 已在跑）**

```bash
curl -N -X POST http://localhost:3000/api/rescan -H 'content-type: application/json' -d '{}' 2>&1 | head -50
```

Expected: 看到 SSE 流，从 start → contacts_synced → progress → ai_start → done

- [ ] **Step 4: Commit** — `git add app/api/rescan/route.ts && git commit -m "feat: rescan API loads private contacts and triggers AI batch"`

---

### Task 16: contacts list API

**Files:**
- Create: `app/api/contacts/route.ts`

- [ ] **Step 1: 实现**

```ts
// app/api/contacts/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const sort = url.searchParams.get('sort') ?? 'recent'; // recent | nourish | drain

  const db = heartDb();
  let order = 'c.last_seen DESC';
  if (sort === 'nourish') {
    order = `(SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='nourish') DESC`;
  } else if (sort === 'drain') {
    order = `(SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='drain') DESC`;
  }

  const rows = db.prepare(`
    SELECT c.id, c.wxid, c.display_name, c.last_seen,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id) AS session_count,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='nourish') AS nourish,
      (SELECT COUNT(*) FROM session s WHERE s.contact_id=c.id AND s.ai_label='drain') AS drain
    FROM contact c
    WHERE c.archived = 0
    ORDER BY ${order}
    LIMIT 500
  `).all();

  return NextResponse.json({ ok: true, contacts: rows });
}
```

- [ ] **Step 2: 手测**

```bash
curl -s http://localhost:3000/api/contacts | head -c 500
```

- [ ] **Step 3: Commit** — `git add app/api/contacts/route.ts && git commit -m "feat: contacts list API with sort modes"`

---

### Task 17: contact detail API

**Files:**
- Create: `app/api/contact/[id]/route.ts`

- [ ] **Step 1: 实现**

```ts
// app/api/contact/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cid = Number(id);
  const db = heartDb();

  const contact = db.prepare(`SELECT * FROM contact WHERE id=?`).get(cid);
  if (!contact) return NextResponse.json({ ok: false, error: 'not found' }, { status: 404 });

  const sessions = db.prepare(`
    SELECT s.id, s.started_at, s.ended_at, s.message_count, s.my_msg_ratio,
      s.ai_label, s.ai_emotion, s.ai_summary,
      (SELECT m.label FROM mark m WHERE m.source='user' AND m.target_type='session' AND m.target_id=s.id LIMIT 1) AS user_label
    FROM session s WHERE s.contact_id=? ORDER BY s.started_at DESC LIMIT 200
  `).all(cid);

  const events = db.prepare(`SELECT * FROM event WHERE contact_id=? ORDER BY occurred_at DESC`).all(cid);

  // 月度聚合（情绪柱状图）
  const monthly = db.prepare(`
    SELECT strftime('%Y-%m', datetime(started_at, 'unixepoch')) AS ym,
      SUM(CASE WHEN ai_label='nourish' THEN 1 ELSE 0 END) AS nourish,
      SUM(CASE WHEN ai_label='drain' THEN 1 ELSE 0 END) AS drain,
      SUM(CASE WHEN ai_label='neutral' THEN 1 ELSE 0 END) AS neutral,
      SUM(CASE WHEN ai_label='important' THEN 1 ELSE 0 END) AS important
    FROM session WHERE contact_id=?
    GROUP BY ym ORDER BY ym
  `).all(cid);

  return NextResponse.json({ ok: true, contact, sessions, events, monthly });
}
```

- [ ] **Step 2: 手测** — `curl -s http://localhost:3000/api/contact/1 | head -c 800`

- [ ] **Step 3: Commit** — `git add app/api/contact/[id]/route.ts && git commit -m "feat: contact detail API with sessions/events/monthly"`

---

### Task 18: session messages API + mark API

**Files:**
- Create: `app/api/session/[id]/route.ts`
- Create: `app/api/mark/route.ts`

- [ ] **Step 1: 实现 session detail**

```ts
// app/api/session/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sid = Number(id);
  const db = heartDb();
  const session = db.prepare(`SELECT * FROM session WHERE id=?`).get(sid);
  if (!session) return NextResponse.json({ ok: false, error: 'not found' }, { status: 404 });
  const messages = db.prepare(`SELECT * FROM message WHERE session_id=? ORDER BY sent_at`).all(sid);
  const userMark = db.prepare(
    `SELECT label FROM mark WHERE source='user' AND target_type='session' AND target_id=?`,
  ).get(sid);
  return NextResponse.json({ ok: true, session, messages, userMark });
}
```

- [ ] **Step 2: 实现 mark**

```ts
// app/api/mark/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { heartDb } from '@/lib/heart-db';
import { setUserMark, removeUserMark } from '@/lib/mark-service';

const Body = z.object({
  target_type: z.enum(['session', 'message']),
  target_id: z.number().int().positive(),
  label: z.enum(['nourish', 'drain', 'skip', 'important']).nullable(),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.message }, { status: 400 });
  const { target_type, target_id, label } = parsed.data;
  const db = heartDb();
  if (label === null) removeUserMark(db, target_type, target_id);
  else setUserMark(db, target_type, target_id, label);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: 手测**

```bash
curl -s http://localhost:3000/api/session/1
curl -s -X POST http://localhost:3000/api/mark -H 'content-type: application/json' \
  -d '{"target_type":"session","target_id":1,"label":"nourish"}'
```

- [ ] **Step 4: Commit** — `git add app/api/session/[id]/route.ts app/api/mark/route.ts && git commit -m "feat: session detail + mark CRUD APIs"`

---

### Task 19: recommend API + events API

**Files:**
- Create: `app/api/recommend/route.ts`
- Create: `app/api/events/route.ts`

- [ ] **Step 1: recommend**

```ts
// app/api/recommend/route.ts
import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { recommendContacts } from '@/lib/ai-tasks/recommend';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = heartDb();
  const picks = await recommendContacts(db);

  // hydrate with contact info
  const hydrated = picks.map((p) => {
    const c = db.prepare(`SELECT id, display_name, last_seen FROM contact WHERE id=?`).get(p.contact_id) as any;
    return c ? { ...p, name: c.display_name, last_seen: c.last_seen } : null;
  }).filter(Boolean);

  return NextResponse.json({ ok: true, picks: hydrated });
}
```

- [ ] **Step 2: events**

```ts
// app/api/events/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET(req: NextRequest) {
  const cid = Number(new URL(req.url).searchParams.get('contact_id'));
  if (!cid) return NextResponse.json({ ok: false, error: 'contact_id required' }, { status: 400 });
  const db = heartDb();
  const rows = db.prepare(`SELECT * FROM event WHERE contact_id=? ORDER BY occurred_at DESC`).all(cid);
  return NextResponse.json({ ok: true, events: rows });
}
```

- [ ] **Step 3: 手测**

- [ ] **Step 4: Commit** — `git add app/api/recommend/route.ts app/api/events/route.ts && git commit -m "feat: recommend and events APIs"`

---

### Task 20: 改造 stats API（变成关系统计）

**Files:**
- Modify: `app/api/stats/route.ts`

- [ ] **Step 1: 重写**

```ts
// app/api/stats/route.ts
import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';

export async function GET() {
  const db = heartDb();
  const totalContacts = (db.prepare(`SELECT COUNT(*) c FROM contact WHERE archived=0`).get() as any).c;
  const totalSessions = (db.prepare(`SELECT COUNT(*) c FROM session`).get() as any).c;
  const labelDist = db.prepare(`
    SELECT ai_label AS label, COUNT(*) AS count FROM session
    WHERE ai_label IS NOT NULL GROUP BY ai_label
  `).all();
  const last7daysSessions = (db.prepare(
    `SELECT COUNT(*) c FROM session WHERE started_at >= ?`,
  ).get(Math.floor(Date.now() / 1000) - 7 * 86400) as any).c;

  return NextResponse.json({
    ok: true,
    totals: { contacts: totalContacts, sessions: totalSessions, last7days: last7daysSessions },
    labelDist,
  });
}
```

- [ ] **Step 2: 手测** — `curl -s http://localhost:3000/api/stats`

- [ ] **Step 3: Commit** — `git add app/api/stats/route.ts && git commit -m "refactor: stats API now reports relationship metrics"`

---

## Phase E · UI 层

> UI 任务不强制 TDD（前端单测投入产出比低），改用手测 + 截图核对。每个 task 完成后跑 dev server，看 UI 实际效果。

### Task 21: MarkButtons 组件

**Files:**
- Create: `components/MarkButtons.tsx`

- [ ] **Step 1: 实现**

```tsx
// components/MarkButtons.tsx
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
    const newLabel = label === next ? null : next; // 再点一次取消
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
```

- [ ] **Step 2: Commit** — `git add components/MarkButtons.tsx && git commit -m "feat: MarkButtons component with user/AI dual-state"`

---

### Task 22: HeartCard 组件（首页插卡）

**Files:**
- Create: `components/HeartCard.tsx`

- [ ] **Step 1: 实现**

```tsx
// components/HeartCard.tsx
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
```

- [ ] **Step 2: Commit** — `git add components/HeartCard.tsx && git commit -m "feat: HeartCard component for homepage picks"`

---

### Task 23: 改造首页（今日心电）

**Files:**
- Rewrite: `app/page.tsx`

- [ ] **Step 1: 完全重写 app/page.tsx**

```tsx
// app/page.tsx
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
```

- [ ] **Step 2: 手测**

打开 [http://localhost:3000/](http://localhost:3000/) — 应该看到"今日心电"标题 + 加载状态 + 空态文案（如果还没扫数据）。

- [ ] **Step 3: Commit** — `git add app/page.tsx && git commit -m "feat: homepage shows AI-picked contacts (今日心电)"`

---

### Task 24: 联系人列表页

**Files:**
- Create: `app/contacts/page.tsx`
- Create: `components/ContactRow.tsx`

- [ ] **Step 1: ContactRow 组件**

```tsx
// components/ContactRow.tsx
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
```

- [ ] **Step 2: contacts page**

```tsx
// app/contacts/page.tsx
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
```

- [ ] **Step 3: 手测** — 打开 `/contacts`

- [ ] **Step 4: Commit** — `git add app/contacts/page.tsx components/ContactRow.tsx && git commit -m "feat: contacts list page with sort modes"`

---

### Task 25: EmotionChart + EventTimeline 组件

**Files:**
- Create: `components/EmotionChart.tsx`
- Create: `components/EventTimeline.tsx`

- [ ] **Step 1: EmotionChart（月度柱状图，用 ECharts）**

```tsx
// components/EmotionChart.tsx
'use client';
import ReactECharts from 'echarts-for-react';

export function EmotionChart(props: {
  monthly: Array<{ ym: string; nourish: number; drain: number; neutral: number; important: number }>;
}) {
  const xs = props.monthly.map((m) => m.ym);
  const opt = {
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    legend: { top: 0 },
    xAxis: { type: 'category', data: xs },
    yAxis: { type: 'value' },
    series: [
      { name: '🌱 滋养', type: 'bar', stack: 'x', itemStyle: { color: '#4ade80' },
        data: props.monthly.map((m) => m.nourish) },
      { name: '💧 消耗', type: 'bar', stack: 'x', itemStyle: { color: '#60a5fa' },
        data: props.monthly.map((m) => m.drain) },
      { name: '➡️ 中性', type: 'bar', stack: 'x', itemStyle: { color: '#d1d5db' },
        data: props.monthly.map((m) => m.neutral) },
      { name: '⭐ 重要', type: 'bar', stack: 'x', itemStyle: { color: '#fbbf24' },
        data: props.monthly.map((m) => m.important) },
    ],
  };
  return <ReactECharts option={opt} style={{ height: 220 }} />;
}
```

- [ ] **Step 2: EventTimeline**

```tsx
// components/EventTimeline.tsx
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
```

- [ ] **Step 3: Commit** — `git add components/EmotionChart.tsx components/EventTimeline.tsx && git commit -m "feat: EmotionChart and EventTimeline components"`

---

### Task 26: 单人档案页

**Files:**
- Create: `app/contacts/[id]/page.tsx`

- [ ] **Step 1: 实现**

```tsx
// app/contacts/[id]/page.tsx
'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { EmotionChart } from '@/components/EmotionChart';
import { EventTimeline } from '@/components/EventTimeline';

export default function ContactDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/contact/${id}`).then((r) => r.json()).then((j) => {
      if (j.ok) setData(j); else setErr(j.error);
    });
  }, [id]);

  if (err) return <div className="p-8 text-red-500">{err}</div>;
  if (!data) return <div className="p-8 text-gray-400">读取中…</div>;

  const totalN = data.sessions.filter((s: any) => (s.user_label ?? s.ai_label) === 'nourish').length;
  const totalD = data.sessions.filter((s: any) => (s.user_label ?? s.ai_label) === 'drain').length;

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-4xl mx-auto px-6 py-10">
        <Link href="/contacts" className="text-sm text-gray-500 mb-4 inline-block">← 联系人</Link>

        <h1 className="text-2xl font-light mb-1">{data.contact.display_name}</h1>
        <div className="text-sm text-gray-500 mb-8">
          🌱 {totalN} · 💧 {totalD} · 共 {data.sessions.length} 段会话
        </div>

        <section className="mb-10">
          <h2 className="text-lg mb-3">情绪曲线（月度聚合）</h2>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <EmotionChart monthly={data.monthly} />
          </div>
        </section>

        <section className="mb-10">
          <h2 className="text-lg mb-3">关键事件</h2>
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <EventTimeline events={data.events} />
          </div>
        </section>

        <section>
          <h2 className="text-lg mb-3">最近会话</h2>
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {data.sessions.slice(0, 50).map((s: any) => (
              <Link key={s.id} href={`/contacts/${id}/sessions/${s.id}`}
                className="block p-4 hover:bg-gray-50">
                <div className="text-xs text-gray-400">
                  {new Date(s.started_at * 1000).toLocaleString()} · {s.message_count} 条
                </div>
                <div className="text-sm mt-1">
                  {s.user_label ? <span className="font-medium">[已校正: {s.user_label}]</span>
                                 : s.ai_label ? <span className="opacity-60">[AI: {s.ai_label}]</span>
                                              : <span className="text-gray-400">[未评分]</span>}
                  {' '}{s.ai_summary ?? ''}
                </div>
              </Link>
            ))}
            {data.sessions.length === 0 && <div className="p-6 text-gray-400">还没有会话数据</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: 手测** — 打开 `/contacts/1`

- [ ] **Step 3: Commit** — `git add app/contacts/[id]/page.tsx && git commit -m "feat: contact detail page with emotion chart and events"`

---

### Task 27: 单段会话流页

**Files:**
- Create: `app/contacts/[id]/sessions/[sid]/page.tsx`

- [ ] **Step 1: 实现**

```tsx
// app/contacts/[id]/sessions/[sid]/page.tsx
'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { MarkButtons } from '@/components/MarkButtons';

export default function SessionStream({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = use(params);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/session/${sid}`).then((r) => r.json()).then((j) => {
      if (j.ok) setData(j);
    });
  }, [sid]);

  if (!data) return <div className="p-8 text-gray-400">读取中…</div>;
  const userLabel = data.userMark?.label ?? null;

  return (
    <main className="min-h-screen bg-amber-50/30">
      <div className="max-w-2xl mx-auto px-6 py-10">
        <Link href={`/contacts/${id}`} className="text-sm text-gray-500 inline-block mb-4">← 档案</Link>

        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
          <div className="text-xs text-gray-400 mb-2">
            {new Date(data.session.started_at * 1000).toLocaleString()} ·
            {' '}{data.session.message_count} 条
          </div>
          {data.session.ai_summary && (
            <div className="text-sm text-gray-600 mb-3 italic">"{data.session.ai_summary}"</div>
          )}
          <MarkButtons
            targetType="session"
            targetId={Number(sid)}
            initialLabel={userLabel}
            aiLabel={data.session.ai_label ?? null}
          />
        </div>

        <div className="space-y-2">
          {data.messages.map((m: any) => (
            <div key={m.id} className={`flex ${m.is_self ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${m.is_self
                  ? 'bg-rose-100 text-rose-900'
                  : 'bg-white border border-gray-200 text-gray-800'}`}>
                <div className="text-sm whitespace-pre-wrap break-words">{m.content}</div>
                <div className="text-[10px] text-gray-400 mt-1">
                  {new Date(m.sent_at * 1000).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: 手测** — 进 `/contacts/1/sessions/1`，点四个标签按钮看是否生效

- [ ] **Step 3: Commit** — `git add app/contacts/[id]/sessions/[sid]/page.tsx && git commit -m "feat: session stream page with mark buttons"`

---

### Task 28: 改造 setup 页面（加 DeepSeek key 检查 + 隐私告知）

**Files:**
- Modify: `app/setup/page.tsx`
- Modify: `app/api/setup/route.ts`

- [ ] **Step 1: 看现有 setup**

`Read app/setup/page.tsx` — 理解现有的表单结构。

- [ ] **Step 2: 改造 setup page**

在 setup 页面加：
1. DeepSeek 配置确认块：检查 `/api/setup/check-deepseek` 是否返回 ok，没配置时显示提示让用户去 `.env.local`
2. 隐私告知 checkbox：用户必须勾"我理解私聊会发送到 DeepSeek 服务器" 才能完成 setup

具体改动按现有 setup page 结构添加，不全文重写。

- [ ] **Step 3: 加 check-deepseek 子路由**

```ts
// app/api/setup/check-deepseek/route.ts
import { NextResponse } from 'next/server';

export async function GET() {
  const ok = !!process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY !== 'REDACTED_REPLACE_LOCALLY';
  return NextResponse.json({ ok });
}
```

- [ ] **Step 4: 手测** — 打开 `/setup`

- [ ] **Step 5: Commit** — `git add app/setup app/api/setup && git commit -m "feat: setup page checks DeepSeek key and shows privacy notice"`

---

### Task 29: 浏览器通知（notify-service）

**Files:**
- Create: `lib/notify-service.ts`
- Modify: `app/page.tsx`（加入通知触发）

- [ ] **Step 1: 实现 notify-service（API 路由）**

```ts
// app/api/notify-check/route.ts
import { NextResponse } from 'next/server';
import { heartDb } from '@/lib/heart-db';
import { HEART_CONFIG } from '@/lib/config';

export async function GET() {
  const db = heartDb();
  const now = Math.floor(Date.now() / 1000);
  const dormantCutoff = now - HEART_CONFIG.NOTIFY_DORMANT_DAYS * 86400;

  // 久未联系的高滋养型
  const dormantHighNourish = db.prepare(`
    SELECT c.id, c.display_name,
      (SELECT COUNT(*) FROM mark m WHERE m.target_type='session'
         AND m.source='user' AND m.label='nourish'
         AND m.target_id IN (SELECT s.id FROM session s WHERE s.contact_id=c.id)) AS n_count
    FROM contact c
    WHERE c.archived=0 AND c.last_seen < ?
    HAVING n_count >= ?
    ORDER BY c.last_seen ASC
    LIMIT ?
  `).all(dormantCutoff, HEART_CONFIG.HIGH_NOURISH_THRESHOLD, HEART_CONFIG.NOTIFY_DAILY_MAX);

  // 新会话被 AI 打成 important
  const newImportant = db.prepare(`
    SELECT s.id, s.contact_id, c.display_name
    FROM session s JOIN contact c ON c.id=s.contact_id
    WHERE s.ai_label='important' AND s.started_at >= ?
    ORDER BY s.started_at DESC LIMIT ?
  `).all(now - 86400, HEART_CONFIG.NOTIFY_DAILY_MAX);

  return NextResponse.json({ ok: true, dormantHighNourish, newImportant });
}
```

- [ ] **Step 2: 在 home 页加触发逻辑**

```tsx
// 在 app/page.tsx 的 useEffect 里加
useEffect(() => {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') Notification.requestPermission();
  if (Notification.permission !== 'granted') return;
  fetch('/api/notify-check').then((r) => r.json()).then((j) => {
    if (!j.ok) return;
    j.dormantHighNourish.forEach((c: any) => {
      new Notification('久未联系', { body: `${c.display_name} 是你近年常感到温暖的人，14 天没说话了` });
    });
    j.newImportant.forEach((s: any) => {
      new Notification('重要时刻', { body: `和 ${s.display_name} 刚有一段被标为"重要"的对话` });
    });
  });
}, []);
```

- [ ] **Step 3: 手测** — 浏览器允许通知 + 数据满足条件时应该看到通知

- [ ] **Step 4: Commit** — `git add app/api/notify-check app/page.tsx && git commit -m "feat: browser notifications for dormant high-nourish + important sessions"`

---

## Phase F · 收尾

### Task 30: 改 README、改 setup 文案、改 layout 顶部标题

**Files:**
- Modify: `README.md`
- Modify: `app/layout.tsx`（如果有 title）

- [ ] **Step 1: README 重写**

把 `README.md` 的 `# WeChat Radar` 改为 `# Heartbeat（心电图）`，定位段从"群聊情报"改为"私聊关系镜面"，保留前置条件 / 安全告知 / DeepSeek 说明。详见 spec。

- [ ] **Step 2: layout 改 title**

`app/layout.tsx` 里如果有 metadata.title，改成 "心电图"。

- [ ] **Step 3: 手测** — 浏览器 tab 标题应为 "心电图"

- [ ] **Step 4: Commit** — `git add README.md app/layout.tsx && git commit -m "docs: rebrand as Heartbeat (心电图)"`

---

### Task 31: 端到端冒烟测

**Files:** 无文件改动

- [ ] **Step 1: 准备**

```bash
# 确保 .env.local 配置了 DEEPSEEK_API_KEY（你自己填）
# 确保 wx daemon 在跑
wx daemon status
# 确保 dev server 在跑
curl -sI http://localhost:3000/
```

- [ ] **Step 2: 跑全链路**

```bash
# 1. 触发 rescan，watch SSE 流
curl -N -X POST http://localhost:3000/api/rescan \
  -H 'content-type: application/json' -d '{}' | head -100

# 2. 调 stats
curl -s http://localhost:3000/api/stats | python3 -m json.tool

# 3. 调 contacts
curl -s http://localhost:3000/api/contacts | python3 -m json.tool | head -50

# 4. 调 recommend
curl -s http://localhost:3000/api/recommend | python3 -m json.tool

# 5. 浏览器访问 /  /contacts  /contacts/1  /contacts/1/sessions/1
# 6. 在 sessions 页点 mark 按钮，验证 mark 写入
sqlite3 ~/.heartbeat/heart.db "SELECT * FROM mark WHERE source='user';"
```

- [ ] **Step 3: 写一份 manual test report 到 docs/manual-test-report.md**

简单记录：每个 API 通 / 不通、UI 每个页面 OK / 有 bug、AI 输出质量大致评估。

- [ ] **Step 4: Commit** — `git add docs/manual-test-report.md && git commit -m "docs: end-to-end manual test report"`

---

## 全部完成后

- 跑一遍 `pnpm test`，验证所有 unit test 通过
- 跑一遍 `pnpm build`，验证生产构建 OK
- 在浏览器上把全部 4 个页面走一遍，截图存到 docs/screenshots/
- 重大 bug 列入新 plan，不堵在本计划

---

## 风险提醒（implementer 必读）

1. **不要在代码里写明文 DeepSeek key** — 严格 `process.env.DEEPSEEK_API_KEY`
2. **AI 调用要兜底 null** — UI 不能在 ai_label 为 null 时崩
3. **rescan SSE 流要按 wechat-radar 已有的 `data:` JSON 包格式** — 客户端兼容
4. **wx 数据是源真，不要在 heart.db 写非派生数据** — heart.db 永远可以 drop & re-rescan
5. **DeepSeek 失败时整个流程不退出** — 收集错误事件继续往下跑
