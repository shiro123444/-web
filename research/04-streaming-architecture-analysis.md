# Hermes 与 PathMind 的流式架构分析

## 1. 结论先行

两套系统都支持“流式”，但它们流的不是同一层东西。

- `Hermes` 的强项是：把**模型 token 流**、**工具进度流**、**OpenAI-compatible SSE** 和 **run lifecycle event stream** 接成一条成熟通用链路。
- `PathMind` 的强项是：把**模型 token 流**、**工具调用状态**、**前端控制事件** 和 **SSE 页面消费**绑得更像产品，而不是纯 Agent runtime。

如果我们问“谁更像通用 Agent 平台”，答案是 Hermes。  
如果我们问“谁更像适合业务页面联动的流式框架”，答案更偏 PathMind。

## 2. Hermes 是怎么做到流式的

### 2.1 总体链路

Hermes 的流式主链路可以概括为：

1. `run_agent.py` 内部进行模型流式请求
2. 每拿到一个文本 delta，就触发 `stream_delta_callback`
3. 每个工具开始/结束时触发 `tool_progress_callback`
4. `gateway/platforms/api_server.py` 把这两个 callback 接入队列
5. 队列被转换为 SSE，输出给 `/v1/chat/completions` 或 `/v1/runs/{run_id}/events`

也就是说，Hermes 的“流式”不是简单的 `yield text`，而是一个 callback-queue-SSE 的完整桥接系统。

## 3. Hermes 的核心流式部件

### 3.1 Agent 层：`stream_delta_callback`

`AIAgent` 初始化时就接收两个关键回调：

- `stream_delta_callback`
- `tool_progress_callback`

参考：

- `/home/shiro/Projects/hermes-agent/run_agent.py:544`
- `/home/shiro/Projects/hermes-agent/run_agent.py:551`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:515`

这说明 Hermes 从一开始就把“文本流”和“工具进度流”当成一等能力，而不是后面临时 patch。

### 3.2 模型层：真正消费 upstream delta

Hermes 在 `run_agent.py` 里做了两套流式路径：

- 普通 chat completions 流式
- Codex/Responses API 流式

它在模型流里会逐块读取：

- `delta.content`
- `delta.tool_calls`

并在没有 tool call 时直接触发 `self._fire_stream_delta(delta.content)`。

参考：

- `/home/shiro/Projects/hermes-agent/run_agent.py:4862`
- `/home/shiro/Projects/hermes-agent/run_agent.py:4935`
- `/home/shiro/Projects/hermes-agent/run_agent.py:4986`
- `/home/shiro/Projects/hermes-agent/run_agent.py:4990`
- `/home/shiro/Projects/hermes-agent/run_agent.py:5004`

这是真正的 token-level streaming，不是“模型先回答完，后端再分块切”。

### 3.3 工具层：工具进度也流式化

Hermes 不只流文本，还把工具开始/结束做成进度事件。

在工具执行阶段，无论并发还是串行，都会调用：

- `tool_progress_callback("tool.started", ...)`
- `tool_progress_callback("tool.completed", ...)`

参考：

- `/home/shiro/Projects/hermes-agent/run_agent.py:6875`
- `/home/shiro/Projects/hermes-agent/run_agent.py:6947`
- `/home/shiro/Projects/hermes-agent/run_agent.py:7062`
- `/home/shiro/Projects/hermes-agent/run_agent.py:7281`

这意味着 Hermes 的 UI 不需要自己猜“现在在干嘛”，而是后端直接提供状态流。

### 3.4 API 层：SSE writer 做协议转换

`gateway/platforms/api_server.py` 是 Hermes 流式产品化的关键一层。

它把 agent 回调写入一个 queue，然后 `_write_sse_chat_completion()` 负责：

- 先发 role chunk
- 把普通文本转成 `delta.content`
- 把工具进度转成自定义 SSE event：`event: hermes.tool.progress`
- 结束时发 finish chunk 和 `[DONE]`

参考：

- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:814`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:867`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:946`

这里有一个很值得借鉴的点：

- 工具进度**不混进文本流**
- 而是走单独 SSE event type

这样就不会污染 conversation history，也不会让前端把进度提示当成模型内容保存。

### 3.5 Runs API：结构化生命周期流

除了 OpenAI 风格文本 SSE，Hermes 还额外做了：

- `POST /v1/runs`
- `GET /v1/runs/{run_id}/events`

这是一条更适合前端产品化控制台的“结构化运行事件流”。

参考：

- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:1506`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:1554`
- `/home/shiro/Projects/hermes-agent/gateway/platforms/api_server.py:1708`

## 4. Hermes 流式架构的优点

- token 流是真流，不是假流
- 工具状态和文本状态分离
- SSE 协议已经适配 OpenAI-compatible 前端
- 除了文本 SSE，还有 run lifecycle stream
- 整个链路是 callback → queue → SSE，职责清楚

## 5. Hermes 的代价

- 系统复杂度高
- 回调、队列、API 协议层很多
- 更适合通用 Agent 平台，不适合一开始就照搬进轻业务项目

## 6. PathMind 是怎么做到流式的

### 6.1 总体链路

PathMind 的主链路更偏产品化：

1. `engine.stream()` 从模型边读边产出 JSON 事件
2. `service.stream()` 在 agent/service 层补 runtime 信息
3. `api/agent_routes.py` 用 `StreamingResponse` 包成 SSE
4. Go 网关只是透传 Python SSE
5. 前端消费这些 JSON 事件，并同步驱动页面状态 / UI 命令

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:217`
- `/home/shiro/Projects/PathMind-AI/server-py/app/services/__init__.py:186`
- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:407`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/handler/agent_handler.go:138`

这套结构比 Hermes 更“前端产品导向”。

## 7. PathMind 的 OpenAI 流式实现

### 7.1 真流式读取上游 chunk

`OpenAIEngine.stream()` 用 `httpx` 对上游模型接口开 stream，然后逐行读取：

- `data: ...`
- `[DONE]`
- `delta.content`
- `delta.reasoning_content`
- `delta.tool_calls`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:217`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:304`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:311`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:318`

它和 Hermes 一样，也是“真流式消费 upstream delta”。

### 7.2 工具状态直接变成业务事件

PathMind 在执行工具时，会直接产出：

- `tool_call calling`
- `tool_call done / error`
- `frontend events`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:395`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/openai_engine.py:397`

这里最大差异是：

- Hermes 把工具进度看成 runtime 事件
- PathMind 把工具结果进一步映射成**前端业务事件**

## 8. PathMind 的 Anthropic 流式实现

`AnthropicDirectEngine.stream()` 的策略非常值得研究，因为它不是简单用 SDK：

- 第一轮：直接用 `raw httpx SSE`
- 工具续轮：退回非流式 SDK 调用

原因它写得很直白：

- Python 3.14 + anyio 下 anthropic SDK 流式存在挂起问题
- 所以第一轮用原始 SSE，工具续轮用 SDK 非流式

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/anthropic_engine.py:4`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/anthropic_engine.py:255`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/httpx_sse.py`

这是一种很工程化的“分段 streaming”策略：

- 先保证首字节流出来
- 后续工具轮次再追求稳定性

## 9. PathMind 的前端事件流

### 9.1 前端控制事件是流式一等公民

`base.py` 里定义了：

- `build_frontend_events()`
- `build_frontend_events_from_result()`

这些函数会把工具输入/输出直接变成事件，比如：

- `navigate`
- `toast`
- `graph_command`
- `graph_batch`
- `agent_handoff`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/base.py:20`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/base.py:89`
- `/home/shiro/Projects/PathMind-AI/server-py/app/engines/base.py:143`

这意味着 PathMind 的流式不是只有“字一段段出来”，而是：

- 文本流
- 工具状态流
- 页面动作流
- handoff 流

都统一在一个 SSE 协议里。

### 9.2 API 路由层只是薄包装

`agent_routes.py` 做的事情很薄：

- 调 `service.stream()`
- 拿到 JSON chunk
- 包成 `data: {chunk}\n\n`
- `StreamingResponse(media_type="text/event-stream")`

参考：

- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:415`
- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:443`
- `/home/shiro/Projects/PathMind-AI/server-py/app/api/agent_routes.py:454`

这层的优点是：SSE 语义主要在 engine/service 层完成，不需要路由层知道太多业务细节。

### 9.3 Go 网关只是透传

Go 侧 `agent_handler.go` 做的是：

- 从 Python 拿 SSE body
- 保留 `Content-Type: text/event-stream`
- 原样向外转发

参考：

- `/home/shiro/Projects/PathMind-AI/server-go/internal/handler/agent_handler.go:138`
- `/home/shiro/Projects/PathMind-AI/server-go/internal/handler/agent_handler.go:159`

这个边界非常清晰：

- Python：智能与事件语义
- Go：统一入口、鉴权、限流、网关

## 10. PathMind 流式架构的优点

- token 流是真流
- 前端事件是流式一等公民
- 路由层轻，engine/service 层负责语义
- Go/Python 边界清晰
- 比 Hermes 更贴近“业务页面驱动”

## 11. PathMind 的代价

- 协议类型多，事件种类容易膨胀
- 工具、页面、Agent handoff 都走同一流，需要严格约束 schema
- 如果没有好的前端 dispatcher，事件流会变乱

## 12. 核心差异总结

| 维度 | Hermes | PathMind |
|------|--------|----------|
| 模型 token 流 | 真流 | 真流 |
| 工具进度流 | 强，且单独事件类型 | 有，但更偏业务状态 |
| 前端页面动作流 | 弱于 PathMind | 强 |
| API 网关成熟度 | 很强 | 中高 |
| 适配 OpenAI-compatible 前端 | 很强 | 一般 |
| 适配业务页面联动 | 中 | 很强 |

## 13. 对我们当前系统最值得借鉴的地方

### 借 Hermes

- callback -> queue -> SSE 的桥接思想
- 工具进度和文本流分离
- 不把工具进度污染到 assistant 文本里

### 借 PathMind

- 把 `frontend_action` 当成流式一等公民
- engine/service 产出 JSON 事件，路由层只包 SSE
- 业务前端通过 dispatcher 消费事件

## 14. 对我们当前系统的直接建议

现在我们的党建系统流式链路还是：

- MiniMax 非流式返回整段
- 后端 `streamText()` 再人工切块

这叫“伪流式”。

如果要升级，最优先顺序应该是：

1. 先把 MiniMax 调成真流式  
2. 把 `tool_call` / `frontend_action` / `text` 明确分层  
3. 前端消息支持 markdown 渲染  
4. 再考虑像 Hermes 那样加入独立的工具进度事件类型

## 15. 最后一句话

Hermes 告诉我们“通用 Agent 平台怎样把 streaming 做成熟”。  
PathMind 告诉我们“业务系统怎样把 streaming 变成页面交互”。  

我们当前最应该学的是：

- Hermes 的流式桥接方式
- PathMind 的事件语义设计

而不是完整复制任意一套。
