# Heartbeat（心电图）

> Heartbeat 是 wechat-radar 改造的本地私聊情感工具，让你看见关系的滋养与消耗、情绪轨迹、值得回看的时刻。

[![GitHub stars](https://img.shields.io/github/stars/joeseesun/wechat-radar?style=social)](https://github.com/joeseesun/wechat-radar/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/joeseesun/wechat-radar?style=social)](https://github.com/joeseesun/wechat-radar/network/members)
[![Issues](https://img.shields.io/github/issues/joeseesun/wechat-radar)](https://github.com/joeseesun/wechat-radar/issues)
[![Last commit](https://img.shields.io/github/last-commit/joeseesun/wechat-radar)](https://github.com/joeseesun/wechat-radar/commits/main)
[![License: Non-commercial research](https://img.shields.io/badge/License-Non--commercial%20research-orange.svg)](LICENSE)

![WeChat Radar product preview](docs/assets/product-preview.svg)

**[中文](#中文) | [English](#english)**

> 重要：本项目仅供学习研究和个人非商业实验使用，禁止用于商业盈利。请先阅读 [免责声明](DISCLAIMER.md) 和 [许可证](LICENSE)。

---

<a name="中文"></a>

## 中文

Heartbeat 是一个本地私聊情感工具。它读取你和每个微信好友的私聊历史，识别哪些对话让你温暖、哪些让你消耗，并把值得回看的时刻沉淀下来。

你得到的不是"聊天记录列表"，而是关系层面的洞察：

- 今日心电：基于 AI 评分挑出最值得看的 3-5 个人
- 滋养 / 消耗标记：每段会话可手动标记，AI 也会自动打标
- 情绪轨迹：以时间线和图表呈现一段关系的起伏
- 关键事件：自动抽取道歉、承诺、冲突、关心等高信号片段
- 本地存储：私聊数据存于 `~/.heartbeat/heart.db`，不传第三方
- 浏览器通知：14 天未联系的高滋养联系人、被标为"重要"的新会话会提醒

## AI

Heartbeat 依赖 DeepSeek API 做会话打分和事件抽取。你需要在 `.env.local` 配置 `DEEPSEEK_API_KEY`，否则推荐、事件、自动打标功能不可用。**请注意：相关私聊片段会发送到 DeepSeek 服务器**，请确认你能接受再使用。

## 快速开始

```bash
git clone https://github.com/joeseesun/wechat-radar.git
cd wechat-radar
pnpm install
pnpm rebuild better-sqlite3
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)。首次进入请先访问 `/setup` 配置你的微信名、确认 DeepSeek 隐私说明。

## 前置条件

- [ ] macOS，且已登录微信 4.x
- [ ] 建议使用注册半年以上的小号或测试号，不建议直接使用主力微信号
- [ ] 已测试微信版本：`4.1.9.58`；不建议在更高版本上贸然测试
- [ ] Node.js 20+：`node --version`
- [ ] pnpm：`corepack enable && pnpm --version`
- [ ] wx-cli：`wx --version`
- [ ] wx daemon 正在运行：`wx daemon status`
- [ ] 如果要让话题聚合更好，安装并登录 Codex CLI：`codex --version`

wx-cli 可参考原项目安装与初始化：[jackwener/wx-cli](https://github.com/jackwener/wx-cli)。

## 配置

默认数据目录是 `~/.heartbeat/`，不会写进项目目录。

复制环境变量模板：

```bash
cp .env.example .env.local
```

常用配置：

```bash
DEEPSEEK_API_KEY=sk-xxx          # 必填，否则 AI 功能不可用
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
HEART_DB_PATH=~/.heartbeat/heart.db
WECHAT_RADAR_MY_NAMES=张三,San Zhang,zhangsan
```

`/setup` 页面会把微信名、隐私确认写入本地 config。

## 使用方式

1. 进入首页 `/`，看「今日心电」推荐的 3-5 个人。
2. 点击卡片进入联系人详情，查看情绪轨迹、滋养/消耗统计、关键事件。
3. 进入单个会话详情，给会话打标（滋养 / 消耗 / 重要）。
4. `/contacts` 浏览所有私聊联系人，按最近活跃排序。
5. 点击「重扫」从 wx-cli 拉取最新私聊消息并触发 AI 打分。

## 数据与隐私

Heartbeat 在本机存储数据，但 AI 调用会把私聊片段发送到 DeepSeek：

- `~/.heartbeat/heart.db`：SQLite 主数据库（contact / session / mark / event 表）
- `~/.heartbeat/config.json`：本地配置（微信名 / 隐私确认）
- DeepSeek API：会话评分和事件抽取时，对应片段以 HTTPS 发到 `api.deepseek.com`

安全设计：

- wx-cli 调用使用 `child_process.execFile` 参数数组，不拼 shell
- SQLite 使用 prepared statements
- 页面只以 React 文本节点渲染聊天内容
- 不把微信密钥、会话、数据库、API key 提交进仓库
- `.env.local` 在 `.gitignore` 中

重要风险提示：

- 建议使用注册半年以上的小号或测试号，不建议使用主力微信号。
- 私聊内容会发送到 DeepSeek 服务器，请确认你能接受。涉及他人隐私的对话请慎重。
- 当前只建议读取历史聊天记录，不要自动点赞、评论、发消息、加好友、改资料或做任何写入操作。
- 已测试通过的微信版本是 `4.1.9.58`；不建议在更高版本上贸然测试。
- 请确认你的使用方式符合微信客户端规则、当地法律、对话另一方的隐私预期和你所在组织的合规要求。
- 不要把包含真实私聊内容的数据库或截图上传到公开仓库。

## 免责声明与禁止事项

本项目仅供学习研究、个人评估和非商业实验使用。禁止用于商业盈利，包括但不限于 SaaS、托管服务、付费报表、咨询交付、商业监控、线索挖掘、数据售卖、企业内部生产系统或任何直接/间接商业收益场景。

本项目与腾讯、微信、wx-cli 均无官方关联，未获得腾讯或微信授权、认可、赞助或背书。微信、WeChat、腾讯、Tencent 等名称和商标归其权利人所有。

用户需要自行承担安装、配置、运行、修改、部署、数据处理和传播行为的全部责任。因使用或误用本项目导致的账号限制、数据丢失、隐私泄露、商业损失、法律纠纷、平台处罚、服务中断、误判摘要或其它后果，项目作者和贡献者不承担责任。

完整条款见 [DISCLAIMER.md](DISCLAIMER.md) 和 [LICENSE](LICENSE)。

## 项目结构

```text
app/                 Next.js App Router 页面与 API（首页/contacts/detail/session/setup）
components/          HeartCard / MarkButtons / EmotionChart / EventTimeline / ContactRow
lib/                 wx-cli 封装、heart.db、AI 客户端（DeepSeek）、session-segmenter
scripts/             本地维护脚本
docs/assets/         README 图片与公开素材
```

## 常见问题

| 问题 | 解决方法 |
| --- | --- |
| `wx daemon 未运行` | 先运行 `wx daemon start`，再刷新页面。 |
| `better-sqlite3` native 模块报错 | 运行 `pnpm rebuild better-sqlite3`。 |
| 首页空白 | 先完成 `/setup`，确认 `.env.local` 有 `DEEPSEEK_API_KEY`，再点击「重扫」拉取私聊。 |
| AI 评分一直失败 | 检查 DeepSeek key 是否过期、`DEEPSEEK_BASE_URL` 是否可达。|
| 浏览器没有通知 | 首页加载时浏览器会请求权限，需在地址栏允许；非 https/localhost 环境下 Notification API 受限。|

## 致谢

- [jackwener/wx-cli](https://github.com/jackwener/wx-cli)：本项目依赖它读取本机微信数据。
- [Next.js](https://nextjs.org/)、[ECharts](https://echarts.apache.org/)、[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)。

---

<a name="english"></a>

## English

Heartbeat is a local-first emotional dashboard for WeChat private chats. It reads your one-on-one history and surfaces who nourishes you, who drains you, and which conversations are worth revisiting.

### Features

- Today's heartbeat: top 3-5 contacts surfaced by AI scoring
- Nourish / drain marks on every session (manual + AI auto-label)
- Emotion trajectory chart per contact
- Key events: apologies, promises, conflicts, care moments
- Local SQLite storage at `~/.heartbeat/heart.db`
- Browser notifications for dormant high-nourish contacts and new important sessions

### AI

Heartbeat depends on the DeepSeek API for session scoring and event extraction. Configure `DEEPSEEK_API_KEY` in `.env.local`. **Chat content from your private chats will be sent to DeepSeek servers** — make sure you accept that.

### Install

```bash
git clone https://github.com/joeseesun/wechat-radar.git
cd wechat-radar
pnpm install
pnpm rebuild better-sqlite3
cp .env.example .env.local   # edit DEEPSEEK_API_KEY
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and finish `/setup` first.

### Requirements

- [ ] macOS with WeChat 4.x logged in
- [ ] Prefer a secondary/test WeChat account that has existed for at least six months
- [ ] Tested WeChat version: `4.1.9.58`; newer versions are not recommended for unverified testing
- [ ] Node.js 20+
- [ ] pnpm
- [ ] wx-cli initialized and running
- [ ] DeepSeek API key

### Privacy

By default, runtime data is stored locally under `~/.heartbeat/`. The app does **not** upload your chat database itself, but AI scoring/event extraction sends individual private-chat snippets to DeepSeek's API. You are responsible for using it in a way that respects WeChat rules, local laws, the other party's privacy expectations, and organizational compliance.

Safety guidance:

- Prefer a secondary or test WeChat account that has existed for at least six months.
- Use this project for read-only historical chat access.
- Do not use it for Moments, likes, comments, sending messages, adding friends, profile changes, or any other write/social action.
- The tested WeChat version is `4.1.9.58`; newer versions may carry unknown account risk and are not recommended for unverified testing.
- Private chats involve another person — think carefully before running AI analysis on their words.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| wx daemon is not running | Run `wx daemon start`. |
| better-sqlite3 fails to load | Run `pnpm rebuild better-sqlite3`. |
| Home page empty | Finish `/setup`, ensure `DEEPSEEK_API_KEY` is set, then click rescan. |
| AI scoring fails | Check the DeepSeek key and `DEEPSEEK_BASE_URL` reachability. |
| No browser notifications | Allow notifications in the address bar; Notification API is restricted outside https/localhost. |

## License

Non-commercial research use only. See [LICENSE](LICENSE) and [DISCLAIMER.md](DISCLAIMER.md).
