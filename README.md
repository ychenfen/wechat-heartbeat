# 心电图 · Heartbeat

> 本地私聊情感工具。读你和每个微信好友的一对一历史，识别哪些对话让你温暖、哪些让你消耗，把值得回看的时刻沉淀下来。

[![License: Non-commercial research](https://img.shields.io/badge/License-Non--commercial%20research-orange.svg)](LICENSE)
[![Made with Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-blue)](https://www.sqlite.org/)
[![AI](https://img.shields.io/badge/AI-DeepSeek-purple)](https://deepseek.com/)

**[中文](#中文) · [English](#english)**

> 重要：本项目仅供学习研究和个人非商业实验使用，禁止用于商业盈利。请先阅读 [免责声明](DISCLAIMER.md) 和 [许可证](LICENSE)。

---

<a name="中文"></a>

## 中文

群聊看板很多，私聊却被忽视。

心电图不给你"聊天记录列表"，而是**关系层面的洞察**：

- **今日心电**：DeepSeek 从最近联系人里挑出 3-5 个"值得看的人"，给出理由
- **滋养 / 消耗判定**：每段会话 AI 先打分，你可以一键校正；系统会从校正样本里学你的偏好
- **情绪轨迹**：以月度堆叠图呈现一个人在你生活里的起伏
- **关键事件**：AI 抽取道歉、承诺、冲突、关心、节点性对话等高信号片段
- **久未联系提醒**：浏览器通知 14 天没说话的高滋养联系人
- **本地优先**：会话 / 标签 / 事件全部存 `~/.heartbeat/heart.db`，只在 AI 评分时把会话片段发到 DeepSeek

### 截图

**首次配置**（DeepSeek key / 隐私告知 / 环境自检）

![setup](docs/screenshots/setup.png)

**联系人列表 · 按滋养排序**（多少段会话 / 滋养几次 / 消耗几次）

![contacts by nourish](docs/screenshots/contacts-by-nourish.jpg)

**联系人列表 · 按消耗排序**（看清楚谁让你感到累）

![contacts by drain](docs/screenshots/contacts-by-drain.jpg)

**单人档案**（情绪曲线 · 关键事件 · 最近会话）

![contact detail](docs/screenshots/contact-detail.jpg)

**rescan 进度**（SSE 实时流，逐联系人加载历史 → 批量 AI 打分 → 抽取事件）

![rescan progress](docs/screenshots/rescan-progress.png)

### AI 与隐私权衡

心电图的 AI 评分、事件抽取、首页推荐都依赖 DeepSeek API。流程：

1. `rescan` 时把每段会话（最多 5000 条消息）发送给 DeepSeek
2. DeepSeek 返回标签（滋养 / 消耗 / 中性 / 重要）+ 一句话摘要 + 理由
3. 结果落到本地 `heart.db`，不再二次上传

**这是产品的核心权衡**：你和好友的私聊片段会过第三方服务器。如果不能接受，目前没有本地大模型替代方案（虽然架构允许，但未实现）。

### 快速开始

```bash
git clone <your-fork-url> heartbeat
cd heartbeat
pnpm install
pnpm rebuild better-sqlite3
cp .env.example .env.local
# 编辑 .env.local，把 DEEPSEEK_API_KEY 改成你的真实 key
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)，进 `/setup` 完成首次配置。

### 前置条件

- [ ] macOS，已登录微信 4.x
- [ ] **建议小号或测试号**，不建议主力微信号
- [ ] 已测试微信版本 `4.1.9.58`；更高版本不保证
- [ ] Node.js 20+：`node --version`
- [ ] pnpm：`corepack enable && pnpm --version`
- [ ] DeepSeek API key（[platform.deepseek.com](https://platform.deepseek.com/)）
- [ ] [wx-cli](https://github.com/jackwener/wx-cli) 已安装并初始化（见下节）

### wx-cli 安装（关键依赖）

```bash
# 1. 装 wx-cli
npm install -g @jackwener/wx-cli

# 2. 给微信重签（macOS 进程内存访问需要）
codesign --force --deep --sign - "/Applications/微信.app"

# 3. 重启微信后初始化（要 root，会扫描微信进程内存提取数据库密钥）
killall WeChat && open "/Applications/微信.app"
# 等微信完全登录到聊天列表后：
sudo wx init

# 4. 验证
wx sessions --json -n 5
wx daemon status
```

详细说明见 [jackwener/wx-cli](https://github.com/jackwener/wx-cli)。**重签后的微信弹"想访问其他 App 的数据"是正常现象**（ad-hoc 签名导致的 code identity 变化），不是 wx-cli 在读数据。

### 环境变量

```bash
DEEPSEEK_API_KEY=REDACTED_REPLACE_LOCALLY    # 必填
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
HEART_DB_PATH=~/.heartbeat/heart.db          # 可选
WECHAT_RADAR_MY_NAMES=你的微信昵称,你的英文名   # 用来判断消息是不是你发的
```

### 使用方式

1. **首次进 `/setup`** 填微信昵称、勾选隐私同意
2. **回到 `/`** 点不存在的"重扫"按钮 — 或直接命令行触发：
   ```bash
   curl -N -X POST http://localhost:3000/api/rescan \
     -H 'content-type: application/json' -d '{"full":false}'
   ```
   `full:false` 拉最近 7 天，`full:true` 拉一年
3. **首页今日心电** 看 AI 推荐的"值得看的 3-5 个人"
4. **`/contacts`** 浏览所有联系人，按滋养 / 消耗排序
5. **进入某人档案** 看情绪曲线、关键事件、会话列表
6. **进入某段会话** 滑动 🌱 / 💧 / ➡️ / ⭐ 标签，系统会从你的校正里学

### 数据隐私

| 数据 | 在哪 | 是否上传 |
|---|---|---|
| 微信原始 db 密钥 | `~/.wx-cli/all_keys.json`（wx-cli 管） | 否 |
| 私聊明文消息 | `~/.heartbeat/heart.db` | 否（本地） |
| AI 评分用的会话片段 | DeepSeek 服务器（每段 ~1500 token） | **是** |
| 你打的滋养/消耗标签 | `~/.heartbeat/heart.db` | 否 |
| DeepSeek API key | `.env.local`（`.gitignore` 已排除） | 否 |

安全设计：

- wx-cli 调用全程 `child_process.execFile` + 参数数组（不拼 shell）
- SQLite 全部 prepared statements
- 页面只用 React 文本节点渲染聊天内容
- API key 仅通过 `process.env` 读取，从不进源码

### 风险提示

- **强烈建议小号或测试号**，不要主力微信号
- 心电图只读不写：不发消息、不点赞、不加好友、不改资料
- 微信 4.x 重签后的进程被腾讯检测策略变化时可能影响登录稳定性
- AI 评分主观，不要把它当作关系真相 — 用作触发反思
- **私聊涉及两个人** — 你给关系打标签前，问问自己愿不愿意对方知道你这么标
- 不要把含真实聊天的 db 文件或截图传公开仓库（本仓库的截图已脱敏）

### 项目结构

```text
app/                  Next.js 16 App Router
  page.tsx            今日心电首页
  contacts/           联系人列表 + 单人档案 + 单段会话流
  setup/              首次配置
  api/                rescan / contacts / contact / session / mark / events / recommend / stats / notify-check
components/           HeartCard / ContactRow / MarkButtons / EmotionChart / EventTimeline
lib/
  heart-db.ts         heart.db schema + 单例
  wx.ts               wx-cli 封装（兼容 0.3.x envelope）
  contact-loader.ts   私聊筛选 + 入库
  history-loader.ts   消息拉取 + 会话切分
  session-segmenter.ts  按时间 gap 切会话
  deepseek.ts         DeepSeek 客户端（retry + Zod 校验 + 失败兜底 null）
  ai-tasks/           score / events / recommend prompts
  mark-service.ts     用户校正 CRUD
  config.ts           HEART_CONFIG（阈值常量）
docs/
  superpowers/        design spec + implementation plan（设计文档）
  screenshots/        README 截图
scripts/
  cleanup-non-real-contacts.mjs   清掉数据库里误捞的非真人 contact
```

### 常见问题

| 问题 | 解决 |
|---|---|
| `wx daemon 未运行` | `wx daemon start`，再刷新 |
| `better-sqlite3` native 模块加载失败 | `pnpm rebuild better-sqlite3` 或进入包目录 `npx node-gyp rebuild --release` |
| `wx init` 报 `task_for_pid 失败 (kr=5)` | 按上面 wx-cli 安装步骤做 codesign 重签 + 重启微信 |
| 首页空 / 没有推荐 | 先点 setup → 跑 rescan → 等 AI 批处理完（首次 5-15 分钟）|
| AI 评分一直失败 | 检查 DeepSeek key 余额、`DEEPSEEK_BASE_URL` 网络可达 |
| 没有通知 | 浏览器地址栏允许通知；非 https / localhost 环境受限 |
| 联系人里有公众号 / 客服 | 跑 `node scripts/cleanup-non-real-contacts.mjs` 清掉 |

### 致谢

本项目基于 [wechat-radar](https://github.com/joeseesun/wechat-radar)（群聊情报看板）改造而来，砍掉了群聊视角，重写为私聊情感工具。

- [jackwener/wx-cli](https://github.com/jackwener/wx-cli)：读取本机微信数据
- [Next.js](https://nextjs.org/) · [ECharts](https://echarts.apache.org/) · [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) · [Zod](https://zod.dev/) · [DeepSeek](https://deepseek.com/)

---

<a name="english"></a>

## English

Heartbeat is a local-first **private-chat emotion tool** for WeChat. It reads your one-on-one history and surfaces:

- Who nourishes you, who drains you (AI-scored + user-correctable)
- Emotion trajectory per relationship over time
- Key events (apologies, promises, conflicts, care moments) extracted by AI
- Dormant high-nourish contacts you might want to reach out to
- All stored locally in SQLite; only AI scoring sends snippets to DeepSeek

### Screenshots

See the [Chinese section](#中文) for full screenshots of setup, contact list, contact detail, and rescan progress.

### Install

```bash
git clone <your-fork-url> heartbeat
cd heartbeat
pnpm install
pnpm rebuild better-sqlite3
cp .env.example .env.local   # edit DEEPSEEK_API_KEY
pnpm dev
```

Open [http://localhost:3000/setup](http://localhost:3000/setup), finish setup, then call `/api/rescan` to load and AI-score your private chats.

### Requirements

- macOS with WeChat 4.x logged in (tested on 4.1.9.58)
- Use a **secondary/test WeChat account**, never your main one
- Node.js 20+, pnpm
- [wx-cli](https://github.com/jackwener/wx-cli) installed + initialized (requires `sudo wx init` after re-codesigning WeChat)
- DeepSeek API key

### AI & Privacy Tradeoff

AI scoring, event extraction, and homepage recommendation **send private-chat snippets to DeepSeek's HTTPS API**. Results are then stored locally only. If you can't accept the privacy tradeoff, there is currently no fallback to a local model.

### Safety Notes

- Read-only — Heartbeat never sends messages, likes, comments, or modifies your WeChat account
- Private chats involve another person — think carefully before AI-analyzing their words
- Don't push the database file or unedited screenshots to public repos

### Troubleshooting

See the Chinese [常见问题](#常见问题) section.

## License

Non-commercial research use only. See [LICENSE](LICENSE) and [DISCLAIMER.md](DISCLAIMER.md).
