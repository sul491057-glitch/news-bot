# 📰 科研 & 技术热点日报机器人

基于 GitHub Actions 的自动化 AI & 科研技术日报系统：每日定时抓取一线实验室博客、GitHub 热门开源与前沿论文，调用 DeepSeek API 生成中文技术总结，并自动完成仓库 Markdown 归档、GitHub Issue 发布与多渠道消息推送。

## 🏗️ 系统架构

![news-bot 架构框架图](assets/news-bot-architecture.svg)

五层流水线：触发层 → 抓取层 → 筛选层 → 生成层 → 分发层。无自有服务器，GitHub Actions 是算力，仓库本身是数据库，Issue 是分发渠道，每一层失败都降级、不中断整份日报。

## ✨ 功能特性

- 🤖 **全自动精准定时运行**：由外部 `cron-job.org` 每天 **UTC+8 08:00** 精准调用 GitHub `workflow_dispatch` 触发，彻底避开 GitHub 内置 `schedule` 延迟或漏触发
- 📅 **三段式超长深度精读**：每日生成 `4000~5500` 字三段式中文精读（顶部今日核心速览 → 中部 Google & Antigravity 专属追踪 + 各技术板块深度解读 → 底部精简原文索引），并自动存档至 `daily/` 与 GitHub Issues
- 🧹 **跨天自动去重**：抓取时自动比对最近 3 份历史日报链接，过滤已推旧文章，低频源无更新时自动提示「今日暂无新动态」
- 🔥 **高密度技术信源**：覆盖 Google Antigravity（Changelog + Blog）、Google（DeepMind / Research / AI Blog / Developers）、OpenAI、Anthropic、Hugging Face、GitHub Trending、Hacker News、Rust Blog 与 arXiv
- 🧠 **多模型后端兼容**：优先使用 **DeepSeek 官方 API**（`deepseek-chat`，输入上限 80,000 字符 / 输出 `max_tokens: 8192`），同时兼容硅基流动与任意 OpenAI 兼容接口（如本地 Ollama）
- 📬 **可选多渠道推送（零额外 Token 消耗）**：支持 **QQ 邮箱 / 通用 SMTP**（HTML 排版完整日报 + `🔗 阅读原文` 短链接）、**飞书群机器人**、**Telegram Bot**，未配置密钥时自动跳过

## 📂 项目结构

```text
news-bot/
├── .github/
│   └── workflows/
│       └── daily.yml          # GitHub Actions 定时与推送工作流
├── scripts/
│   ├── sources.js             # 信息源与全文抓取白名单配置
│   ├── fetch-rss.js           # RSS 抓取模块
│   ├── fetch-content.js       # 白名单站点全文提取模块
│   ├── generate-summary.js    # LLM 摘要生成模块（DeepSeek / OpenAI 兼容）
│   ├── generate-md.js         # Markdown 报告生成器
│   ├── notify.js              # 多渠道推送模块（QQ 邮箱 / 飞书 / Telegram）
│   └── run.js                 # 主执行入口
├── assets/
│   └── news-bot-architecture.svg  # 系统架构框架图
├── daily/                     # 每日日报 Markdown 归档目录
├── package.json
└── README.md
```

## 🔌 当前信息源

- **Google Antigravity 官方动态**：`Antigravity Changelog`、`Antigravity Blog`
- **Google AI & 开发者生态**：`DeepMind`、`Google Research`、`Google AI Blog`、`Google Developers Blog`
- **AI / LLM**：`arXiv cs.AI`、`arXiv cs.LG`、`OpenAI Blog`、`Anthropic News`、`Anthropic Research`、`Hugging Face Blog`
- **Agent / 智能体**：`Google News - AI Agents`
- **RAG / 检索增强生成**：`arXiv cs.IR`、`Google News - RAG`
- **LLM / 大语言模型**：`arXiv cs.CL`、`Google News - LLM`
- **GitHub 热门开源**：`GitHub Trending (All)`、`GitHub Trending (Python)`
- **计算机科学 / 软件工程**：`arXiv cs.SE`、`arXiv cs.DC`、`GitHub Blog`、`Rust Blog`、`Hacker News`

## ⚙️ GitHub Secrets 配置

进入仓库 **Settings → Secrets and variables → Actions → New repository secret**：

### 1. 大模型密钥（必需其一）
| Secret 名称 | 说明 |
| :--- | :--- |
| `DEEPSEEK_API_KEY` | **推荐**，DeepSeek 官方 API Key（默认调用 `https://api.deepseek.com` / `deepseek-chat`） |
| `SILICONFLOW_API_KEY` | 备选，硅基流动 API Key |
| `LLM_BASE_URL` / `LLM_MODEL` | 可选，自定义 OpenAI 兼容端点或模型名（如 `deepseek-flash` 或本地 Ollama） |

### 2. 消息推送（均可选，不填自动跳过）
| Secret 名称 | 说明 |
| :--- | :--- |
| `EMAIL_USER` | 发件邮箱（如 `3386602775@qq.com`） |
| `EMAIL_PASS` | 邮箱 SMTP 16 位独立授权码（QQ 邮箱在 设置 → 账号与安全 → 开启 POP3/SMTP 后获取） |
| `EMAIL_TO` | 可选，收件邮箱（不填默认发给 `EMAIL_USER` 自己） |
| `FEISHU_WEBHOOK` | 可选，飞书自定义群机器人 Webhook 地址 |
| `TG_BOT_TOKEN` / `TG_CHAT_ID` | 可选，Telegram Bot Token 与目标 Chat ID |

## 🚀 本地开发与测试

```bash
# 安装依赖
npm install

# 运行单元测试
npm test

# 本地试跑（PowerShell 示例）
$env:DEEPSEEK_API_KEY="your-api-key"
npm start
```

## 📄 License

MIT
