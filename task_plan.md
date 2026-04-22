# Task Plan: 高校基层党建数智化材料分析与系统设计

## Goal
基于当前目录中的政策、文献、案例和综合报告，分析其核心主题与建设方向，并提出一套可落地的高校基层党建数智化系统方案，重点评估知识图谱等能力的融合方式。

## Current Phase
Phase 5

## Phases
### Phase 1: 材料盘点与需求澄清
- [x] 理解用户目标
- [x] 识别材料结构
- [x] 记录初步分析框架
- **Status:** complete

### Phase 2: 文本抽取与主题归纳
- [x] 抽取 PDF 核心文本
- [x] 归纳政策、文献、案例和综合报告要点
- [x] 记录共性问题与建设机会
- **Status:** complete

### Phase 3: 系统架构设计
- [x] 定义系统目标、用户角色与核心场景
- [x] 设计数据层、知识层、应用层和智能层
- [x] 评估知识图谱与 RAG 的融合方式
- **Status:** complete

### Phase 4: 落地路径与风险评估
- [x] 给出建设阶段划分
- [x] 识别数据治理、合规、组织推动风险
- [x] 形成建议优先级
- **Status:** complete

### Phase 5: 结论交付
- [x] 输出材料分析总结
- [x] 输出系统蓝图与演进建议
- [x] 交付给用户
- **Status:** in_progress

## Key Questions
1. 当前材料共同指向的高校基层党建数智化核心需求是什么？
2. 这些材料支撑下，系统最适合从“平台化”还是“知识中台化”切入？
3. 知识图谱在该场景中应承担检索增强、关系推理还是治理中枢角色？

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| 以现有本地材料为主要依据 | 用户明确要求分析当前材料，先做本地证据驱动分析 |
| 将任务拆为材料分析与系统设计两条并行线 | 便于使用 subagent 并行推进，提高收敛速度 |
| 本轮重点以两份指定 PDF 为主，深度分析报告仅作交叉印证 | 保持回答聚焦，同时增强论证密度 |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
|       | 1       |            |

## Notes
- 使用 `planning-with-files` 维持分析过程的外部记忆
- 使用 `backend-architect` 约束系统方案输出结构

## Session Extension: 全局 Agent Runtime 统一

### Goal
将 `/assistant` 页面从旧的本地聊天状态迁移到全局持久 Agent Runtime，使其与悬浮助手共享同一套 run、恢复与流式更新机制。

### Current Phase
Phase 3

### Phases
#### Phase 1: 分叉点梳理
- [x] 确认 `/assistant` 仍使用本地 `messages/tools/loading`
- [x] 确认全局悬浮助手已具备持久 run store 与恢复能力
- [x] 收敛统一方案为“controller + shared workspace + page/sheet 双视图”
- **Status:** complete

#### Phase 2: 共享运行时与视图抽取
- [x] 抽出常驻 `AgentRuntimeController`
- [x] 抽出共享 `AgentRuntimeWorkspace`
- [x] 抽出共享 markdown 渲染组件
- **Status:** complete

#### Phase 3: 助手页接管与验证
- [x] `/assistant` 改为复用共享 runtime workspace
- [x] 保留全局悬浮入口，助手页隐藏重复 launcher
- [x] 完成 eslint、tsc 与 build 验证
- [ ] 继续根据真实使用补更细的 run 恢复/会话体验
- **Status:** in_progress

### Decisions Made
| Decision | Rationale |
|----------|-----------|
| 将 runtime 生命周期从 `GlobalAgentSheet` 中剥离到常驻 controller | 避免 sheet 和 page 各自订阅/轮询，保证 run 生命周期单例化 |
| 将 `/assistant` 变成全局 runtime 的“完整视图” | 统一用户心智，避免一页持久、一页临时的分裂体验 |
| 收起主界面的工具轨迹展示，只保留任务/会话视图 | 用户并非技术人员，前台保持简洁更重要 |

### Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| `react-hooks/set-state-in-effect` 命中 controller 中的 `setStreamingRunId` | 1 | 改用 `useRef` 保存流式 run 标记，避免 effect 内同步 setState |
| `Array.prototype.at` 不被当前 ts target 接受 | 1 | 改回兼容索引写法，不调整编译目标 |
