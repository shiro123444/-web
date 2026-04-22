# Agent Research Index

本目录整理了对以下两个代码库的框架、协议与能力调研：

- `/home/shiro/Projects/hermes-agent`
- `/home/shiro/Projects/PathMind-AI`

## 文档索引

1. `01-hermes-agent-framework-analysis.md`
   - Hermes 的 Agent 主循环、工具框架、浏览器控制能力、API/SSE/MCP 网关能力
2. `02-pathmind-ai-framework-analysis.md`
   - PathMind 的 Python Agent 内核、Go 网关、WebAgent 协议、A2A/P2P/WebMCP 结构
3. `03-comparison-and-lightweight-integration-plan.md`
   - 两套体系对比，以及如何优雅轻量地融入当前党建系统
4. `04-streaming-architecture-analysis.md`
   - Hermes 与 PathMind 的流式链路、SSE 事件、工具流与页面消费机制
5. `05-office-document-rag-architecture.md`
   - 办公文档（PDF / DOCX / PPTX / XLSX）RAG 能力设计，明确 Hermes/PathMind 可借鉴点与不建议照搬点

## 快速结论

- `hermes-agent` 更像“成熟通用 Agent 平台”
- `PathMind-AI` 更像“面向产品的多端 Agent 中台实验场”
- 对当前党建系统最值得借鉴的不是整仓迁移，而是：
  - 复用 PathMind 的“前端控制协议 + Go/Python 代理分层”
  - 借鉴 Hermes 的“工具注册/过滤/浏览器控制/兼容 API”思想
  - 在当前系统中先落一个轻量版“Agent Gateway + Frontend Command Protocol”
