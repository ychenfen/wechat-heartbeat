# Privacy

Heartbeat (心电图) is designed as a local-first private-chat emotion tool, with one important exception (LLM API).

## Local storage

- Chat data is stored in a local SQLite database under `~/.heartbeat/heart.db` by default.
- User-corrected labels (滋养 / 消耗 / 跳过 / 重要), AI-predicted labels, and AI-extracted key events are all stored locally.
- The app reads source data through your local `wx` CLI installation.
- Do not commit `*.db`, `.env.local`, logs, or generated runtime data.

## Data sent to DeepSeek API

Heartbeat sends **the following data over HTTPS to DeepSeek's API** as part of its core mechanism:

- **Session scoring**: each segmented conversation (up to ~5000 messages, but typically dozens) is sent so the AI can return a label and a one-line summary.
- **Key event extraction**: a contact's recent session summaries (already AI-generated short text) are sent so the AI can pick out 0-3 noteworthy events.
- **Homepage recommendation**: aggregated contact summaries (not raw messages) are sent so the AI can pick 3-5 contacts worth surfacing today.

DeepSeek's data handling policies apply. Heartbeat does not store anything on DeepSeek's side; the response is written back to your local DB and the request is not repeated unless you trigger a new rescan.

## WeChat account safety

- 建议使用注册半年以上的小号或测试号，不建议直接使用主力微信号。
- 当前只建议读取历史聊天记录，用于本地检索、聚合和摘要。
- 不建议读取朋友圈，也不要自动点赞、评论、发消息、加好友、改资料或做任何写入/社交操作。
- 已测试通过的微信版本是 `4.1.9.58`；不建议在更高版本上贸然测试，版本变化可能带来不可预期的账号风险。
- 不要把包含真实聊天内容的数据库、截图或导出文件上传到公开仓库。

## Other-party privacy

Private chats involve a second person. Before AI-scoring a conversation, consider whether the person you're chatting with would consent to having that conversation routed through a third-party model. There is no perfect answer — but please think about it.

## Third-party and platform disclaimer

- 本项目与腾讯、微信、wx-cli、DeepSeek 均无官方关联，未获得任一方授权、认可、赞助或背书。
- 你需要自行确认使用方式符合微信客户端规则、当地法律、组织制度和对话方的隐私预期。
- 项目作者和贡献者不对账号限制、数据丢失、隐私泄露、法律纠纷、平台处罚或其它使用后果承担责任。

This project is for learning, research, personal evaluation, and non-commercial experimentation only. Commercial profit, commercial monitoring, paid reporting, hosted services, consulting delivery, data resale, or other revenue-generating use is prohibited. See [DISCLAIMER.md](DISCLAIMER.md) and [LICENSE](LICENSE).
