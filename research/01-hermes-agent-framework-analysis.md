# Hermes Agent 框架与协议分析

## 1. 总体判断

`hermes-agent` 是一套完整度很高的通用 Agent 平台，不是单一聊天后端。

它的核心特征是：

- 统一 Agent 主循环
- 统一工具注册与筛选
- 多工具并行执行能力
- 浏览器、终端、文件、MCP、子代理等完整工具面
- OpenAI 兼容 API Server、MCP Server、ACP 编辑器适配、消息网关等多入口

从“框架成熟度”看，它明显强于 PathMind 当前后端；从“贴近当前党建业务”看，它偏通用基础设施，而不是垂直业务中台。

## 2. 核心架构

源码自述的结构已经非常清晰：

- Agent 主循环：`run_agent.py`
- 工具编排层：`model_tools.py`
- 工具分组与启停：`toolsets.py`
- 浏览器自动化：`tools/browser_tool.py`
- OpenAI 兼容 API 网关：`gateway/platforms/api_server.py`
- MCP Server：`mcp_serve.py`

参考：

- `/home/shiro/Projects/hermes-agent/AGENTS.md`
- `/home/shiro/Projects/hermes-agent/run_agent.py`
- `/home/shiro/Projects/hermes-agent/model_tools.py`

## 3. Agent 主循环

Hermes 的 Agent 运行模型是标准但成熟的“LLM -> tool_calls -> tool execution -> 继续推理”循环。

关键证据：

- `AIAgent` 初始化时会从 `get_tool_definitions()` 装配当前会话可用工具
- toolset 可按平台和配置动态过滤
- 会话、记忆、fallback provider、session DB 都在 Agent 初始化阶段装配

参考：

- `/home/shiro/Projects/hermes-agent/run_agent.py:975`
- `/home/shiro/Projects/hermes-agent/model_tools.py:234`

Hermes 的亮点不在“循环形式新”，而在：

- 工具面足够广
- 平台入口足够多
- 与会话存储、memory、gateway、browser、MCP 深度整合

## 4. 工具框架

Hermes 的工具框架相当成熟。

### 4.1 注册机制

工具模块通过 `registry.register()` 自注册，`model_tools._discover_tools()` 统一导入发现。

优点：

- 增量加工具成本低
- schema、handler、emoji、availability check 在同一处定义
- 支持内置工具、MCP 工具、插件工具共同进入统一工具面

参考：

- `/home/shiro/Projects/hermes-agent/model_tools.py:128`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:2306`

### 4.2 toolset 机制

`toolsets.py` 提供了按场景组织工具的能力，比如：

- `web`
- `browser`
- `file`
- `terminal`
- `hermes-api-server`

这对于“不同入口给不同工具能力”非常实用。

参考：

- `/home/shiro/Projects/hermes-agent/toolsets.py:16`
- `/home/shiro/Projects/hermes-agent/toolsets.py:89`
- `/home/shiro/Projects/hermes-agent/toolsets.py:215`

### 4.3 并行执行

Hermes 明确支持并行 tool call，并且区分：

- 永不并行的工具
- 只读可并行工具
- 路径隔离下可并行的文件工具

这说明它不是简单串行代理，而是认真做过工具编排优化。

参考：

- `/home/shiro/Projects/hermes-agent/run_agent.py:236`
- `/home/shiro/Projects/hermes-agent/run_agent.py:267`
- `/home/shiro/Projects/hermes-agent/run_agent.py:6918`

## 5. Web 端 Agent / 浏览器直接控制能力

这是 Hermes 非常强的一部分。

### 5.1 能力面

Hermes 暴露了完整 browser toolset：

- `browser_navigate`
- `browser_snapshot`
- `browser_click`
- `browser_type`
- `browser_scroll`
- `browser_back`
- `browser_press`
- `browser_get_images`
- `browser_vision`
- `browser_console`

参考：

- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:625`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:2306`

### 5.2 直接控件操控能力

它不是“高层抽象的网页摘要工具”，而是真正的 Web UI 操控层，支持：

- 页面导航
- 基于 ref 的元素点击
- 基于 ref 的输入框填充
- 键盘按键
- 滚动
- DOM/JS 表达式求值
- 控制台与 JS 错误读取
- 截图 + 视觉分析

参考：

- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1271`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1464`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1499`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1647`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1705`

### 5.3 浏览器后端

Hermes 浏览器层并不绑死单一实现，而是支持：

- 本地 Chromium
- Browserbase
- Browser Use
- CDP 连接现有浏览器
- Camofox 反检测本地后端

参考：

- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:3`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:182`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:231`

### 5.4 安全与工程化

浏览器工具做了不少硬化：

- SSRF 保护
- URL secret exfiltration 检测
- 网站访问策略检查
- 会话隔离
- 非活动会话回收
- orphan browser daemon 回收

参考：

- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1282`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1296`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:1307`
- `/home/shiro/Projects/hermes-agent/tools/browser_tool.py:433`

结论：

如果目标是“Agent 直接操作真实网页元素”，Hermes 是当前两个仓库里更成熟、更完整的方案。

## 6. API / SSE / MCP / 跨端协议

### 6.1 OpenAI 兼容 API Server

Hermes 自带一个 OpenAI-compatible HTTP adapter，支持：

- `/v1/chat/completions`
- `/v1/responses`
- `/v1/runs`
- `/v1/runs/{run_id}/events`
- `/v1/models`
- `/health`

参考：

- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:1`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:45`

这意味着它天然适合接 Open WebUI、LobeChat、LibreChat、AnythingLLM 等前端。

### 6.2 SSE 生命周期事件

Hermes API server 明确支持 SSE 流式输出和 run 事件流，这使它不只是“输出 token”，而是能传递结构化运行状态。

参考：

- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:1`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:570`

### 6.3 MCP

Hermes 同时支持：

- MCP client（工具接入）
- MCP server（能力暴露）

`mcp_serve.py` 说明它可把 Hermes 会话、资源与工具暴露给 MCP 客户端。

参考：

- `/home/shiro/Projects/hermes-agent/mcp_serve.py`

### 6.4 ACP / Gateway / 多入口

Hermes 不只有 API：

- CLI
- Messaging gateway
- ACP adapter（编辑器集成）
- MCP server

这说明它是“多入口 Agent runtime”，不是单点聊天服务。

## 7. 优点

- 工程完整度高
- 工具框架成熟
- 浏览器控制非常强
- 协议入口丰富
- toolset 机制适合按平台裁剪能力
- 有会话、记忆、fallback、gateway、MCP 等基础设施

## 8. 缺点与接入风险

- 体量大，移植成本高
- 通用性强，但业务语义弱
- Python 主体较重，不适合直接塞进一个轻量业务后端
- 浏览器能力强，但也意味着安全与资源管理复杂度更高
- 如果我们只想要“前端指令 + 一点点浏览器执行”，整仓接入会过重

## 9. 对当前系统的启发

最值得借鉴的不是整个 Hermes，而是三件事：

1. 工具注册 + toolset 裁剪机制
2. browser tool 的统一协议面
3. OpenAI 兼容 API + SSE lifecycle 入口

不建议：

- 直接把 Hermes 整仓搬进当前党建系统

更建议：

- 借用它的架构思想和协议层，抽取最小子集自行实现
