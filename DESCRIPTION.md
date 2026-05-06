# Autonomous Brain：给 AI Agent 装上自主大脑

## 一、问题发现

在使用 OpenClaw 和 Hermes 等主流 AI Agent 框架两周后，我发现了一个根本性的缺陷：这些框架虽然在宣传中说自己很强大，在 AI 的基础上加了"手脚"（工具执行能力），但它们本质上仍然是被动的执行器，缺少一个真正的"大脑"——自主认知能力。它们只能等主人下命令才行动，不会主动思考"我该做什么"；不会学习主人的偏好和习惯来优化自己的行为；不会根据主人工作和生活的上下文自行判断优先级；记忆靠文件存储，容易错乱丢失；更没有自我反思和持续改进的能力。

经过全网深入研究发现，这不是某个框架的偶然缺陷，而是整个 Agent 行业的系统性空白。OpenClaw 有定时调度（cron/heartbeat）但没有自主目标生成；Hermes 有四层记忆和潜意识观察者但仍然缺少主人偏好推断；AutoGPT/BabyAGI 有任务分解循环但没有持久记忆和自我反思；LangGraph 提供了循环执行基础设施但缺少认知层。所有框架的共同缺口是：没有自主目标生成（从上下文推断该做什么）、没有被动主人行为学习（观察主人做什么来推断他关心什么）、没有动机引擎（从"定时任务"进化到"有理由的行动"）、没有信任递进的自主权控制（从只观察到完全自主的渐进授权机制）。

## 二、解决方案设计

基于以上研究，我设计了 Autonomous Brain——一个独立的认知大脑插件，可以插入 OpenClaw、Hermes 或任何 Agent 框架之上，让 agent 从"手脚"进化为有"大脑"的自主智能体。核心架构包含六个认知引擎协同工作：Goal Generator（从上下文推断应该做什么，不需要主人命令）、Owner Model（通过观察主人在飞书群的行为模式来学习他的偏好、习惯和工作优先级）、Motivation Engine（决定"为什么要现在行动"而不是机械执行定时任务）、Priority Engine（多个竞争目标时按主人偏好排序）、Execution Scheduler（通过标准 adapter 接口将目标分配给具体 agent 执行）、Reflection Engine（回顾执行结果、更新技能库、持续改进）。

安全设计是关键创新点——信任递进机制让 agent 不能越权：Level 0 只观察不行动（初始状态）；Level 1 建议行动但必须等主人批准（需 50 次成功观察才能升级）；Level 2 低风险自主执行、事后汇报（需 100 次成功建议）；Level 3 完全自主但定期接受主人审查（需 200 次成功自主行动）。每次失败扣 5 分信任积分，积分低于阈值一半则降级。这确保 agent 赢得信任才能获得更大自主权，而不是一开始就擅自行动。

记忆架构采用四层设计：Working Memory（短期上下文，LRU 缓存自动过期）、Episodic Memory（事件日志，SQLite 按时间查询）、Semantic Memory（知识事实，SQLite 分类检索）、Procedural Memory（技能手册，SQLite + Markdown 双存储支持版本管理和人类可读）。每一层有独立的保留策略和过期机制，避免记忆无限膨胀。

## 三、实施成果

目前已完成 Phase 1 核心架构的全部实现和测试。具体交付物包括：

数据库层使用 sql.js（WASM 版 SQLite）替代 better-sqlite3，解决了 NAS 上无法编译 native 模块的问题，实现了零配置本地优先的数据存储。三个数据库迁移脚本分别创建了 episodic_memory（事件记忆表，支持按来源、类型、时间范围查询）、semantic_memory（知识记忆表，支持按分类和关键词检索）、procedural_memory（技能记忆表，支持版本管理和成功/失败计数）、owner_preferences（主人偏好表）、behavior_observations（行为观察表）、goals（目标跟踪表）等完整 schema。

MarkdownStore 实现了带 frontmatter 元数据的文件读写，按记忆类型自动组织文件目录，支持列出、搜索和删除操作。四层记忆管理器各自独立工作又统一协调：WorkingMemory 基于 LRU 缓存实现 TTL 过期和容量限制；EpisodicMemory 提供完整的 CRUD 和条件查询；SemanticMemory 支持按分类检索和关键词搜索；ProceduralMemory 实现技能的创建、更新、版本递增、成功/失败计数，同时写入 SQLite 和 Markdown 文件实现双存储。

EventBus 提供了内部 pub/sub 事件系统，支持多个 handler、once 监听、异步处理和错误隔离，让各引擎之间解耦通信。BrainCore 作为主协调器，实现了心跳循环、配置加载、引擎生命周期管理和事件注册。TrustManager 实现了完整的信任递进逻辑：积分累积、阈值晋级、失败扣分和降级机制。配置系统支持 YAML 分层覆盖（default.yaml → nas.yaml → 环境变量），NAS 配置针对资源受限环境做了调整（更长心跳间隔、更少缓存容量、更短数据保留）。

HTTP API 基于 Fastify，提供 health 检查、四层记忆查询、信任状态查看、外部事件注入等接口，为后续 Agent Adapter 的对接提供了标准入口。

技术栈全部 TypeScript，运行在 Docker 容器中，可直接部署在 NAS 上，资源限制设置为 512MB 内存和 1 CPU。28 个单元测试覆盖了 EventBus（6 个）、TrustManager（6 个）和全部记忆层（16 个），全部通过。类型检查零错误。

## 四、下一步

Phase 2 将实现主人偏好学习：通过飞书 API 观察群聊行为模式，提取主人消息频率、关注话题、纠正 agent 的模式等信号，用 LLM 推断偏好并给出置信度评分，主人可以审核和修正错误推断。Phase 3-6 将逐步实现目标生成、动机引擎、主动执行和自我反思，最终让 agent 具备真正的自主性——没有主人命令也能按照主人的思维方式去学习、去干和主人工作或生活相关的活。