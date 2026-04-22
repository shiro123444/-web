# PathMind-AI 框架与协议分析

## 1. 总体判断

`PathMind-AI` 不是单一后端，而是一个多层实验平台，核心结构是：

- Python Agent 内核：`server-py`
- Go API Gateway：`server-go`
- 传统前端与业务服务：`src / server`
- WebSocket 实时通道
- A2A 协议参考
- libp2p P2P 实验
- WebMCP 浏览器内 agent 能力暴露

它的最大价值不在“某一层做得特别极致”，而在“把多种 Agent 通讯与前端控制形态都试了一遍”。

## 2. Python Agent 内核

### 2.1 Agent registry

PathMind 用 `AgentDef` 注册多个专业 Agent：

- `career-advisor`
- `graph-analyst`
- `learning-coach`
- `code-reviewer`
- `web-coder`
- `document-reader`
- `quick-qa`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/agents/registry.py`

这意味着它是“多专长 agent 路由”模型，而不是单 agent。

### 2.2 Agent 路由接口

FastAPI 暴露的 Agent 主接口很完整：

- `/query`
- `/stream`
- `/sessions`
- `/approvals/*`
- `/task-templates/*`
- `/graph/feedback`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:306`
- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:328`

相比 Hermes，这一层更贴近产品级业务流程。

### 2.3 输出协议

`BaseEngine` 把一些工具结果直接映射成前端事件：

- `navigate`
- `toast`
- `ui_command`
- `graph_command`
- `graph_batch`
- `agent_handoff`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/base.py:20`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/base.py:84`

这是 PathMind 很有价值的一点：

它不是只把工具结果返回给模型，而是把“前端可执行动作”作为一等协议对象处理。

## 3. WebAgent 协议层

这是 PathMind 最值得借鉴的部分之一。

### 3.1 webagent_core 是独立协议层

`webagent_core` 明确分出了：

- `protocol.py`
- `contracts.py`
- `runtime.py`
- `orchestrator.py`
- `data_adapter.py`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/protocol.py`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/contracts.py`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/data_adapter.py`

这说明作者有意识地把业务服务与协议边界拆开，目标是未来可以抽成 SDK。

### 3.2 标准化计划与编排契约

协议里定义了：

- `PROTOCOL_VERSION = "webagent.v1"`
- `WebAgentPlanNode`
- `WebAgentPlan`
- `OrchestratorConfig`

支持：

- planner / executor mode
- max_steps
- max_workers
- retries
- critique / dynamic_replan
- budget

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/protocol.py:12`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/protocol.py:45`

这比当前党建 demo 后端强很多，因为它已经把“编排配置”显式协议化了。

### 3.3 多租户与工件契约

`contracts.py` 里定义了：

- `TenantContext`
- `ArtifactContract`
- `WorkerArtifact`
- `ApprovalProvider`
- `SandboxPolicy`
- `AuditSink`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/contracts.py:19`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/contracts.py:31`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/webagent_core/contracts.py:77`

这意味着它考虑了：

- 多租户上下文
- worker artifact 标准输出
- 审批 / 沙箱 / 审计的可插拔边界

## 4. 直接前端操控能力

PathMind 的“web agent”不是 Hermes 那种浏览器自动化，而是“前端指令协议”。

### 4.1 图谱控制

它把图谱前端动作做成工具：

- `emit_graph_command`
- `emit_graph_batch`

支持：

- `focus_node`
- `filter_type`
- `clear_filters`
- `fit_view`
- `highlight_path`
- `expand_node`
- `open_panel`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/tools/builtin/graph/tools.py:64`
- `/home/shiro/Projects/PathMind-AI/server-py/app/tools/builtin/graph/tools.py:115`

### 4.2 首页 / 页面控制

它还定义了前端级工具：

- `navigate_page`
- `show_toast`
- `scroll_to_section`
- `set_theme`
- `emit_ui_command`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/tools/builtin/homepage/tools.py:171`
- `/home/shiro/Projects/PathMind-AI/server-py/app/tools/builtin/homepage/tools.py:225`

这类工具的特点是：

- 不依赖浏览器自动化
- 不去 click DOM 元素
- 而是直接发业务语义化前端命令

这对当前党建系统非常重要，因为我们的页面是可控的自家前端，不一定需要 Hermes 那种重型网页操控。

## 5. Go 网关与跨端代理

### 5.1 Go 是统一 API 门面

`server-go` 把很多接口统一挂在一个网关上，然后转发到 Python Agent 服务。

包括：

- `/api/agent/query`
- `/api/agent/stream`
- `/api/ai/dispatch/stream`
- `/api/ws/agent`
- `/api/agent/tools`
- `/api/agent/skills`

参考：

- `/home/shiro/Projects/PathMind-AI/server-go/cmd/server/main.go:143`
- `/home/shiro/Projects/PathMind-AI/server-go/cmd/server/main.go:260`

### 5.2 AgentProxyService

Go 侧的 `AgentProxyService` 很关键，它提供：

- 同步 query
- SSE stream proxy
- dispatch stream proxy
- capabilities / sessions / approvals / task templates
- tools / skills / executeSkill
- circuit breaker

参考：

- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:1`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:492`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:517`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:545`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:603`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/service/agent_proxy_service.go:1130`

这一层的设计相当适合当前党建系统，因为它把：

- 业务 API
- Agent API
- SSE
- metrics
- 审批
- session

都收在一个相对轻量的网关门面中。

### 5.3 WebSocket

PathMind 还提供 WebSocket agent 接口，但它比 SSE 路径简化得多：

- `query`
- `interrupt`（尚未完成）

参考：

- `/home/shiro/Projects/PathMind-AI/server-go/internal/handler/ws_handler.go`

结论：

- SSE 是它更成熟的主线
- WebSocket 是补充而不是核心

## 6. A2A / P2P / WebMCP

### 6.1 A2A

仓库直接带了 A2A protocol 参考库与文档。A2A 的特点是：

- agent 与 agent 通讯
- JSON-RPC 2.0 over HTTP(S)
- 支持 discovery、streaming、async push
- 适合跨系统协作，而不是页面内控制

参考：

- `/home/shiro/Projects/PathMind-AI/A2A/README.md`

### 6.2 P2P

`server-p2p` 是 go-libp2p 的最小化实验层，当前注册协议：

- `/pathmind/file/1.0`
- `/pathmind/ai/1.0`

但当前实现还比较早期，基本是 echo / heartbeat 级别，不适合直接拿到党建系统生产化。

参考：

- `/home/shiro/Projects/PathMind-AI/server-p2p/README.md`
- `/home/shiro/Projects/PathMind-AI/server-p2p/internal/protocol/handler.go`

### 6.3 WebMCP

`webmcp-sh` 是另外一条很重要的线：

- 利用 `navigator.modelContext`
- 让网页本身把能力暴露成 AI-callable tools
- 通过 `useWebMCP` / `useWebMCPPrompt` 在 React 页面里注册工具与 prompts

参考：

- `/home/shiro/Projects/PathMind-AI/webmcp-sh/README.md`
- `/home/shiro/Projects/PathMind-AI/webmcp-sh/REACT_WEBMCP_REQUIREMENTS.md`
- `/home/shiro/Projects/PathMind-AI/webmcp-sh/src/react-app/hooks/useMCPNavigationTool.ts`

这条线的意义在于：

- 不需要 Agent 去 scrape DOM
- 页面直接暴露语义化能力给浏览器内 agent
- 特别适合自己的站点、自控前端

## 7. PathMind 的最大优点

- 已经把“前端动作”协议化
- Python Agent 内核和 Go 网关职责相对清晰
- 有 session、approval、task template、metrics、feedback 等产品型能力
- 具备多种跨端实验接口：SSE、WS、A2A、P2P、WebMCP

## 8. PathMind 的问题

- 整体比较像“实验场”，协议多、层次多，完全收敛度不如 Hermes
- WebSocket 路径不成熟
- A2A / P2P / WebMCP 不是一条统一主线，而是多个方向并存
- 直接网页元素控制不强，更多是前端动作协议
- 需要较强的架构裁剪，否则会显得重

## 9. 对当前党建系统的启发

对我们最有用的不是整个 PathMind，而是四个可复用思想：

1. Python Agent 内核 + Go/Node 网关的分层
2. 前端动作协议化，而不是让 Agent 硬控 DOM
3. SSE 为主、WebSocket 为辅
4. tool feedback / batch feedback / approval / task template 这些产品化接口
