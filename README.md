# Autonomous Brain

给 AI Agent 用的自主认知大脑插件 — 让 agent 从"手脚"进化为有"大脑"的自主智能体。

## 问题

当前 AI Agent 框架（OpenClaw、Hermes 等）只有工具执行能力（手脚），缺少自主认知能力（大脑）：

- 等主人命令才行动，不会主动干活
- 不学习主人的偏好和习惯
- 记忆靠文件存储，容易错乱
- 没有自我反思和改进能力

## 方案

Autonomous Brain 插入现有 Agent 框架之上，提供 6 个认知引擎：

| 引擎 | 作用 | 状态 |
|------|------|------|
| **Goal Generator** | 从上下文推断应该做什么 | Phase 3 |
| **Owner Model** | 学习主人的偏好、习惯、优先级 | Phase 2 |
| **Motivation Engine** | 决定"为什么要现在行动" | Phase 3 |
| **Priority Engine** | 多目标竞争时的排序 | Phase 3 |
| **Execution Scheduler** | 通过 adapter 执行到具体 agent | Phase 4 |
| **Reflection Engine** | 自我反思、技能进化 | Phase 5 |

### 信任递进机制

安全设计，agent 不能越权：

| 级别 | 行为 | 条件 |
|------|------|------|
| Level 0 | 只观察，不行动 | 初始状态 |
| Level 1 | 建议行动，等主人批准 | 50 次成功观察 |
| Level 2 | 低风险自主执行，事后汇报 | 100 次成功建议 |
| Level 3 | 完全自主，定期审查 | 200 次成功自主行动 |

### 记忆架构（4层）

```
Working Memory  →  短期上下文 (LRU 缓存, TTL 过期)
Episodic Memory →  事件日志 (SQLite, 按时间查询)
Semantic Memory →  知识事实 (SQLite, 分类+搜索)
Procedural Memory → 技能手册 (SQLite + Markdown, 版本管理)
```

## 快速开始

### 本地开发

```bash
cd autonomous-brain
npm install
npm run dev
```

### Docker 部署（NAS）

```bash
# 配置环境变量
cat > .env << 'EOF'
LLM_API_KEY=your-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o
FEISHU_APP_ID=your-app-id
FEISHU_APP_SECRET=your-app-secret
EOF

# 构建并启动
docker compose up -d

# 健康检查
curl http://localhost:3000/health
```

### 测试

```bash
npm test              # 运行全部测试
npm run test:coverage # 覆盖率报告
```

## API 接口

| 路径 | 方法 | 说明 |
|------|------|------|
| `/health` | GET | 健康检查 + 状态 |
| `/memory/working` | GET | 工作记忆 |
| `/memory/episodic` | GET | 事件记忆 (支持 source/eventType/since/limit) |
| `/memory/semantic/:key` | GET | 查询知识事实 |
| `/memory/semantic` | GET | 搜索知识 (支持 category/keyword) |
| `/memory/procedural` | GET | 全部技能列表 |
| `/memory/procedural/:name` | GET | 查询特定技能 |
| `/trust` | GET | 信任级别和积分状态 |
| `/events` | POST | 注入外部事件 |

### 事件注入示例

```bash
# 注入一个观察事件
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{"type": "observation", "payload": {"source": "feishu", "content": "用户9点发送了消息"}}'
```

## 项目结构

```
autonomous-brain/
├── src/
│   ├── core/          # BrainCore 主循环, BrainConfig 配置, EventBus 事件, types 类型
│   ├── engines/       # 6 个认知引擎 (Phase 2-5 逐步实现)
│   ├── memory/        # 4层记忆管理器
│   ├── storage/       # SQLite Database, MarkdownStore, 3 个 migrations
│   ├── adapters/      # OpenClaw/Hermes/Feishu adapter (Phase 4)
│   ├── api/           # Fastify HTTP 服务 + routes
│   ├── prompts/       # LLM prompt 模板 (Phase 3)
│   └── index.ts       # 入口
├── config/            # default.yaml + nas.yaml
├── tests/             # 28 tests, 全部通过
├── memory/            # 运行时记忆文件目录 (bind-mounted)
├── Dockerfile
└── docker-compose.yml
```

## 技术栈

| 层 | 选择 | 为什么 |
|---|------|--------|
| 语言 | TypeScript | 广泛生态, NAS兼容 |
| 数据库 | sql.js (WASM SQLite) | 无需 native 编译, NAS友好 |
| 存储 | SQLite + Markdown | 结构化+可读, Git可追踪 |
| HTTP | Fastify | 快速, TypeScript原生 |
| Agent通信 | HTTP REST | 框架无关 |
| 定时 | node-cron | 简单可靠 |
| 飞书 | @larksuiteoapi/node-sdk | 官方SDK |
| 测试 | Vitest | 快速, TS原生 |

## 实施进度

| Phase | 目标 | 状态 |
|-------|------|------|
| 1 | 核心架构 + 4层记忆 + 信任系统 | **完成** |
| 2 | 主人偏好学习 + Feishu 观察 | 待开始 |
| 3 | 目标生成 + 动机引擎 | 待开始 |
| 4 | 主动执行 + Agent Adapter | 待开始 |
| 5 | 自我反思 + 技能进化 | 待开始 |
| 6 | OpenClaw 集成 + NAS部署 | 待开始 |

## 配置

`config/default.yaml` 定义默认参数，`config/nas.yaml` 为 NAS 环境覆盖：

```yaml
brain:
  heartbeat_interval: 600000  # 心跳间隔(ms)
  autonomy_level: 0           # 初始信任级别

memory:
  working_memory_ttl: 7200000  # 工作记忆过期(ms)
  episodic_retention_days: 60  # 事件记忆保留天数
  semantic_retention_days: 180 # 知识记忆保留天数

trust:
  initial_level: 0
  advancement_thresholds:
    level_1: 50
    level_2: 100
    level_3: 200
  failure_penalty: 5
```