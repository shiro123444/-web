# Findings

## Scope
- 仅评估 `/home/shiro/July/党/party-api` 当前本地实现
- 重点关注 Agent 路由、工作流、协议、工具能力与架构质量

## Initial Notes
- 后端文件极少，说明评估重点应放在单文件结构与协议设计，而不是复杂模块关系

## Workflow Findings
- 后端仅有一个核心文件 `server.mjs`，总代码约 271 行，说明实现目标偏向“最小可运行演示”
- Agent 相关公开接口只有两个：
  - `GET /api/agent/public/tools`：返回静态工具清单
  - `POST /api/agent/public/stream`：返回基于 SSE 的流式事件
- 工作流主链路是：
  - 接收 prompt
  - 本地 `buildAssistantAnswer(prompt)` 做关键词匹配
  - 通过 `setTimeout` 人工延时发送 `task_receipt`、`tool_call`、`text`、`done` 事件
  - 最终关闭 SSE 连接
- `tool_call` 事件当前不是由真实工具执行驱动，而是固定时间点伪造发出
- `/api/agent/public/tools` 声明了 3 个工具：
  - `query_knowledge_graph`
  - `search_materials`
  - `draft_party_doc`
- 实际流式执行中只会发出前两个工具的完成事件，`draft_party_doc` 仅存在于工具清单中，并未真实参与任何执行
- 智能回答生成逻辑不是模型推理，也不是图谱/RAG 检索结果拼装，而是 `buildAssistantAnswer()` 中基于关键词的硬编码模板回复
- Neo4j 的真实作用主要体现在图谱 seed 与 `/api/party/graph` 查询，对 `/api/agent/public/stream` 的回答内容没有真正在线参与决策

## Architecture Findings
- 当前实现采用 `Express + neo4j-driver + SSE`，依赖极少，部署与理解成本都很低
- 所有职责都耦合在单文件内：
  - 配置与依赖初始化
  - 图谱 seed
  - 图谱查询
  - 材料数据
  - 工具声明
  - Agent 协议输出
- 优点是极简、容易演示、容易改；缺点是缺少清晰边界，无法形成“框架”
- 当前没有看到以下能力：
  - 工具注册/执行抽象
  - 工作流编排层
  - 任务状态持久化
  - 错误恢复/重试
  - 观测日志/trace/run store
  - 多 Agent、多任务、多租户隔离
  - 模型层接入与 prompt 管理
  - 权限、限流、审计

## Evaluation Draft
- **简洁性**：高。代码短、依赖少、协议直观，适合 PoC 与前端联调
- **优秀性**：中等偏低。作为 demo 很顺手，但距离“优秀后端 Agent 框架”还有明显差距
- **创新性**：有限。SSE 事件格式和“工具轨迹 + 文本流”的交互体验是合理的，但整体是常见 demo 结构，不属于框架创新
- 更准确地说，它的亮点在于“把 Agent UI 所需协议最小化跑通”，而不是“发明了新的 Agent 后端范式”
