# Hermes vs PathMind 对比与轻量集成方案

## 1. 一句话对比

- Hermes：成熟通用 Agent 平台
- PathMind：面向产品的多协议 Agent 中台实验场

## 2. 关键差异

| 维度 | Hermes | PathMind | 对我们意味着什么 |
|------|--------|----------|------------------|
| Agent 框架成熟度 | 高 | 中高 | Hermes 更像可复用 runtime |
| 浏览器直接控件操控 | 强 | 弱 | 需要网页元素硬控时看 Hermes |
| 前端动作语义协议 | 中 | 强 | 自家前端联动更适合 PathMind 思路 |
| API / SSE 网关 | 强 | 强 | 两者都可借鉴 |
| MCP 能力 | 强 | 中高 | Hermes 更成熟，PathMind 有接入层 |
| A2A / P2P / WebMCP | 弱/中 | 强 | PathMind 更适合研究跨端扩展 |
| 业务贴合度 | 低 | 中高 | PathMind 更像业务中台雏形 |
| 接入成本 | 高 | 中 | PathMind 思路更轻 |

## 3. 当前党建系统真正需要什么

从我们的系统目标看，短期最需要的不是“超强通用 Agent 平台”，而是：

1. 一个稳定的 Agent 后端入口
2. 一个清晰的流式协议
3. 一套前端动作协议
4. 少量高价值工具
5. 后续可扩展到审批、审计、任务模板

也就是说，我们最需要的是：

- PathMind 的“产品协议层”
- Hermes 的“工具框架思想”

而不是完整复制其中任意一套。

## 4. 最优雅轻量的接入路线

### 路线建议

采用“PathMind 式前端协议 + Hermes 式工具组织”的混合方案。

### 4.1 后端保持轻量

当前党建系统建议维持：

- 一个轻量 API / SSE 服务
- 一个 Agent service 层
- 一个 tool registry

不要一开始引入：

- P2P
- A2A server
- WebSocket 主链路
- 重型 browser automation runtime

### 4.2 把前端动作协议化

优先做的不是 `browser_click`，而是自家前端协议：

- `navigate_page`
- `show_toast`
- `emit_panel_command`
- `emit_graph_command`
- `emit_graph_batch`
- `scroll_to_section`
- `set_filter`
- `open_material`

这样 Agent 不需要知道 DOM 结构，只需要输出业务动作。

这条路线比网页自动化更稳，也更轻。

### 4.3 Tool Registry 用 Hermes 思想

后端建议引入统一工具注册层，至少具备：

- `name`
- `description`
- `input_schema`
- `handler`
- `toolset`
- `availability_check`

这样后续可以自然扩展：

- `graph`
- `materials`
- `assistant`
- `authoring`
- `coding`

### 4.4 SSE 作为主协议

建议主通道直接采用结构化 SSE，事件类型至少包括：

- `task_receipt`
- `tool_call`
- `frontend_action`
- `text`
- `worker_done`
- `done`
- `error`

其中 `frontend_action` 直接承接 PathMind 那种前端控制事件。

### 4.5 浏览器直接控制只做“外挂能力”

如果后续真的需要 Agent 操作第三方网页，再引入 Hermes 风格 browser tool 子模块。

但建议它是：

- 可选 toolset
- 独立 worker
- 独立安全边界

而不是默认主链路。

原因：

- 我们当前主要场景是“自家系统 + 图谱 + 材料库 + 助手”
- 这类场景用前端语义动作比 DOM 自动化更可靠

## 5. 建议的分阶段实现

### Phase A: 先做轻量 Agent Gateway

目标：

- 在当前党建系统里形成一个干净的 Agent 后端入口

实现：

- `POST /api/agent/stream`
- 统一 tool registry
- SSE 结构化事件
- 前端 command dispatcher

### Phase B: 补业务协议

目标：

- Agent 真正能驱动我们的界面和业务

实现：

- 图谱命令批次执行
- 材料库导航与筛选
- 空态建议与页面跳转
- task template / prompt presets

### Phase C: 再补治理能力

目标：

- 进入可审计、可运营状态

实现：

- approval
- audit log
- session memory
- metrics
- task template runs

### Phase D: 最后再考虑高级扩展

只在需要时引入：

- 浏览器自动化
- MCP external tools
- A2A
- P2P
- WebMCP

## 6. 我建议的直接落地方向

如果下一步开始动手，我建议优先做下面这个最小版本：

### 后端

- 新建 `agent-runtime/` 或 `party-agent/`
- 抽出 `registry.ts/py`
- 抽出 `stream protocol`
- 抽出 `frontend action protocol`

### 前端

- 新建 `agent-event-dispatcher`
- 能消费 `navigate / toast / graph_command / graph_batch`
- 把现有图谱页和首页接上 dispatcher

### 初始工具

- `query_knowledge_graph`
- `search_materials`
- `navigate_page`
- `show_toast`
- `emit_graph_command`
- `emit_graph_batch`
- `draft_party_doc`

这套已经足够形成一个“轻而优雅”的党建 Agent 系统雏形。

## 7. 最终建议

最优雅轻量的方案不是：

- 搬 Hermes
- 也不是复制整套 PathMind

而是：

- 用 PathMind 的“前端动作协议 + 网关分层”
- 借 Hermes 的“工具注册 + toolset + 可扩展 browser 子系统”
- 在当前党建系统里实现一个更小、更干净、业务优先的 Agent Runtime

## 8. 当前落地进展

- 已完成全局持久 Agent Runtime 的第一版落地：后端 run 持久化、SSE 流式、前端 store 恢复、全局悬浮助手入口
- 已完成 `/assistant` 与全局 runtime 的统一：
  - `AgentRuntimeController` 常驻管理 run 摘要、快照、SSE 和 polling
  - `AgentRuntimeWorkspace` 同时服务于悬浮 sheet 与 `/assistant` 页面
  - `/assistant` 不再维护本地消息状态，而是成为全局 runtime 的完整视图
- 当前前台展示遵循“轻量、非技术化”原则：
  - 展示当前任务、最近任务、对话内容
  - 弱化工具轨迹，不把内部执行细节堆给用户
- 因此当前系统已经从“助手页里的一次性智能面板”提升到“全站可唤起、跨页可恢复的持久助手入口”

## 9. 图谱目标自动匹配进展

- 已按 `shiro_ieee.pdf` 的轻量主干落地第一期：
  - `约束抽取 -> Neo4j 全量节点自动匹配 -> 邻接证据子图 -> 基于 facts 的回答`
- 当前不是手写规则表驱动，而是后端从 Neo4j 节点全集里做归一化匹配和打分
- 保持了原有前端协议稳定：
  - `show_toast`
  - `emit_graph_batch`
  - `navigate_page`
- 已加入低置信保护：
  - 未定位到明确节点时不会自动跳转图谱页
  - 会返回明确的“暂未定位到对象”文案
- 这意味着系统已经从“规则触发图谱演示”升级为“基于真实图谱节点与关系的轻量证据驱动联动”
