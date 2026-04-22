# Progress Log

## Session: 2026-04-21

### Phase 1: 材料盘点与需求澄清
- **Status:** complete
- **Started:** 2026-04-21
- Actions taken:
  - 盘点当前目录文件与研究材料结构
  - 读取 `planning-with-files` 与 `backend-architect` 技能说明
  - 确认可使用 `pdftotext` 抽取 PDF 文本
  - 抽取并阅读政策法规、学术文献、典型案例三类 PDF 的首页与关键段落
  - 提炼出四类典型模式：数据驱动、平台整合、组织延伸、智能辅助
- Files created/modified:
  - `task_plan.md` (created)
  - `findings.md` (created)
  - `progress.md` (created)
  - `findings.md` (updated)

### Phase 2: 文本抽取与主题归纳
- **Status:** complete
- Actions taken:
  - 抽取并通读 `综合分析报告.pdf` 全文
  - 抽取并通读 `省党建课题申报（数智化转型背景下高校基层党建创新）.pdf` 全文
  - 补充检索政策法规、学术文献、典型案例三份深度分析报告中的问题、结论、风险和建议段落
  - 对比“综合研究视角”与“湖北省属高校二级院系立项视角”的异同
  - 形成问题域、隐含需求和项目价值主张的证据清单
- Files created/modified:
  - `/tmp/party_analysis/综合分析报告.txt` (generated)
  - `/tmp/party_analysis/省党建课题申报.txt` (generated)
  - `/tmp/party_analysis/政策法规深度分析报告.txt` (generated)
  - `/tmp/party_analysis/学术文献深度分析报告.txt` (generated)
  - `/tmp/party_analysis/典型案例深度分析报告.txt` (generated)
  - `task_plan.md` (updated)
  - `findings.md` (updated)
  - `progress.md` (updated)

## Test Results
| Test | Input | Expected | Actual | Status |
|------|-------|----------|--------|--------|
| PDF 工具检查 | `command -v pdftotext` | 找到可用文本抽取工具 | `/run/host/usr/bin/pdftotext` | ✓ |
| 核心材料抽取 | `pdftotext -layout <pdf>` | 获取可检索文本 | 两份核心 PDF 与三份补充报告均成功转文本 | ✓ |

## Error Log
| Timestamp | Error | Attempt | Resolution |
|-----------|-------|---------|------------|
|           |       | 1       |            |

## 5-Question Reboot Check
| Question | Answer |
|----------|--------|
| Where am I? | Phase 3，正在把材料约束转成系统蓝图 |
| Where am I going? | 进入 Phase 4-5，补充分期路线、风险规避并完成交付 |
| What's the goal? | 基于当前材料产出一套高校基层党建数智化系统建议 |
| What have I learned? | 系统应走轻前台、强中台、业务耦合、知识增强的渐进路线 |
| What have I done? | 已完成材料盘点、关键文本抽取和系统设计约束收敛 |

### Phase 3: 系统架构设计
- **Status:** complete
- Actions taken:
  - 基于“五层架构”收敛系统蓝图
  - 明确知识图谱承担对象关系组织、政策规则映射、资源标签治理、智能检索增强和风险洞察支撑
  - 使用两个 subagent 分别完成“材料问题域/立项价值”与“系统蓝图/图谱设计”并行分析
  - 形成 `高校基层党建数智协同中台方案建议.md` 作为交付底稿
- Files created/modified:
  - `findings.md` (updated)
  - `高校基层党建数智协同中台方案建议.md` (created)

### Phase 4: 落地路径与风险评估
- **Status:** complete
- Actions taken:
  - 明确 MVP、一期、二期三阶段路线
  - 识别重平台冲动、形式主义数字化、数据安全、AI越界、图谱空转等风险
  - 给出“轻入口+中台+高频微服务”优先级建议
- Files created/modified:
  - `高校基层党建数智协同中台方案建议.md` (updated)

### Phase 5: 原型迁移与运行确认
- **Status:** complete
- Actions taken:
  - 将 `party-ui` 与 `party-api` 从 `PathMind-AI` 目录迁移到当前工作区
  - 确认依赖目录与构建产物一并复制完成
  - 停止旧路径服务，改为从当前工作区重新启动前后端
  - 验证 `3001` 前端与 `4300` 后端健康检查可用
- Files created/modified:
  - `party-ui/` (copied into workspace)
  - `party-api/` (copied into workspace)
  - `findings.md` (updated)
  - `progress.md` (updated)

## Session: 2026-04-22

### Phase 6: Agent Runtime 统一视图
- **Status:** complete
- Actions taken:
  - 读取并比对 `GlobalAgentSheet` 与 `/assistant` 的实现，确认页面仍走旧本地状态
  - 新增 `AgentRuntimeController`，将 run 列表同步、active run 快照拉取、SSE 与 polling 恢复逻辑常驻化
  - 新增 `AssistantMarkdown` 与 `AgentRuntimeWorkspace`，把对话区、最近任务、当前任务与输入区抽成共享组件
  - 将 `/assistant` 页面改为直接复用共享 runtime workspace
  - 调整全局 sheet：复用共享 workspace，并在 `/assistant` 路由隐藏浮动 launcher
  - 为 runtime store 增加 `mergeRunSummaries`，让 run 列表摘要也能恢复到本地 store
- Files created/modified:
  - `party-ui/src/components/agent/assistant-markdown.tsx` (created)
  - `party-ui/src/components/agent/agent-runtime-controller.tsx` (created)
  - `party-ui/src/components/agent/agent-runtime-workspace.tsx` (created)
  - `party-ui/src/components/agent/global-agent-sheet.tsx` (updated)
  - `party-ui/src/components/layout/authenticated-layout.tsx` (updated)
  - `party-ui/src/features/party-assistant/index.tsx` (updated)
  - `party-ui/src/stores/agent-runtime-store.ts` (updated)
  - `task_plan.md` (updated)
  - `findings.md` (updated)
  - `progress.md` (updated)

## Test Results
| Test | Input | Expected | Actual | Status |
|------|-------|----------|--------|--------|
| ESLint | `pnpm -C party-ui exec eslint src/components/agent src/features/party-assistant/index.tsx src/components/layout/authenticated-layout.tsx src/stores/agent-runtime-store.ts` | 无 lint error | 退出 0 | ✓ |
| TypeScript | `pnpm -C party-ui exec tsc -b` | 类型通过 | 退出 0 | ✓ |
| Production build | `pnpm -C party-ui build` | 前端成功打包 | Vite build 成功，仅保留既有大 chunk warning | ✓ |
| 助手页冒烟 | 访问 `http://127.0.0.1:3001/assistant` | 页面直接显示持久 run 的当前任务与回答 | 页面正常渲染，显示历史任务“带我看教师第一党支部的关系” | ✓ |
| 全局入口冒烟 | 访问 `http://127.0.0.1:3001/materials` | 非助手页保留悬浮入口 | `launcherCount = 1` | ✓ |

## Error Log
| Timestamp | Error | Attempt | Resolution |
|-----------|-------|---------|------------|
| 2026-04-22 | `react-hooks/set-state-in-effect` 命中 controller | 1 | 用 `useRef` 替代 effect 内的 `setState` |
| 2026-04-22 | `Array.prototype.at` 与当前 ts target 不兼容 | 1 | 改用索引访问最后一条消息 |

### Phase 7: 图谱目标自动匹配与证据回答
- **Status:** complete
- Actions taken:
  - 新增 `graph-resolver.mjs`，实现图谱约束抽取、节点归一化与打分、证据子图检索、基于 facts 的回答 prompt 与 fallback 文案
  - 将 `runtime.mjs` 的图谱分支改为“三段式”：抽约束、解目标、查证据
  - 加入低置信保护：未命中或证据为空时，不再发送图谱跳转动作
  - 在 `task_receipt` 中保留匹配元数据，便于后续调试与可解释性扩展
  - 为图谱解析器补充 `node:test` 覆盖，并完成真实 API 与浏览器端冒烟
- Files created/modified:
  - `party-api/agent/graph-resolver.mjs` (created)
  - `party-api/agent/graph-resolver.test.mjs` (created)
  - `party-api/agent/runtime.mjs` (updated)
  - `party-api/agent/protocol.mjs` (updated)
  - `party-api/agent/run-manager.mjs` (updated)
  - `party-api/server.mjs` (updated)
  - `findings.md` (updated)
  - `progress.md` (updated)

## Additional Test Results
| Test | Input | Expected | Actual | Status |
|------|-------|----------|--------|--------|
| Node unit tests | `node --test party-api/agent/graph-resolver.test.mjs` | 抽取、匹配、证据子图通过 | 3/3 passed | ✓ |
| Runtime stub smoke | `runAgentTurn + fake graphResolver` | 图谱命中/未命中/材料分支正确 | 事件链正确 | ✓ |
| Real API smoke | `POST /api/agent/runs` with graph/material prompts | 图谱命中时触发跳转，未命中时不跳转 | 真实 run completed，事件与文本符合预期 | ✓ |
| Browser smoke | `/assistant` 输入“带我看看人工智能学院党委” | 跳转 `/graph` 并展示节点详情区域 | `URL=/graph`，`HAS_NODE_DETAIL=true`，`HAS_TARGET=true` | ✓ |

### Phase 8: 办公文档 RAG 架构设计
- **Status:** complete
- Actions taken:
  - 深查 Hermes 在文档/RAG上的真实形态，确认其更偏技能生态与检索思想，而非产品化工作流
  - 深查 PathMind 的文档上传、异步 ingest、pgvector、缓存、rerank 与前端查询链路，确认其本质为 PDF-first RAG
  - 补充外部官方资料：Docling、Unstructured、Qdrant、pgvector
  - 输出面向当前党建系统的 Office 文档 RAG 设计稿，明确推荐采用 `Docling-first + Python sidecar + pgvector-first`
- Files created/modified:
  - `research/05-office-document-rag-architecture.md` (created)
  - `research/README.md` (updated)
  - `progress.md` (updated)

### Phase 9: 文档库第一阶段实现
- **Status:** complete
- Actions taken:
  - 新增 `party-docs` FastAPI sidecar，使用 `pypdf / python-docx / python-pptx / openpyxl` 做多格式文档解析
  - 新增 SQLite FTS 文档块存储与查询逻辑，支持 ingest/query/delete
  - 在 `party-api` 中新增文档上传、列表、查询、下载、删除接口，并异步调度 sidecar ingest
  - 前端新增 `/documents` 页面与导航入口，支持上传、检索、下载、删除
  - 实测打通 `txt / docx / xlsx / pptx` 上传、索引和查询
- Files created/modified:
  - `party-docs/app.py` (created)
  - `party-docs/requirements.txt` (created)
  - `party-api/document-store.mjs` (created)
  - `party-api/server.mjs` (updated)
  - `party-api/package.json` (updated)
  - `party-api/.env.example` (updated)
  - `party-ui/src/lib/party-api.ts` (updated)
  - `party-ui/src/features/party-documents/index.tsx` (created)
  - `party-ui/src/routes/_authenticated/documents.tsx` (created)
  - `party-ui/src/components/layout/data/sidebar-data.ts` (updated)
  - `party-ui/src/features/party-dashboard/index.tsx` (updated)
  - `findings.md` (updated)
  - `progress.md` (updated)

## More Test Results
| Test | Input | Expected | Actual | Status |
|------|-------|----------|--------|--------|
| Python syntax | `python3 -m py_compile party-docs/app.py` | sidecar 语法通过 | 通过 | ✓ |
| Node syntax | `node --check party-api/server.mjs && node --check party-api/document-store.mjs` | 后端语法通过 | 通过 | ✓ |
| Frontend types/build | `pnpm -C party-ui exec tsc -b` / `pnpm -C party-ui build` | 新页面、路由、API 可编译 | 通过 | ✓ |
| Frontend lint | `pnpm -C party-ui exec eslint ...documents...` | 无 lint error | 通过 | ✓ |
| API upload/list | 上传 `txt/docx/xlsx/pptx` | 列表状态变为 `indexed` | 4 种类型均完成索引 | ✓ |
| API query | `组织生活覆盖率 提升计划` / `AI+教育行动计划 联动任务` | 命中 xlsx/pptx/txt/docx 片段 | 返回相关片段 | ✓ |
| Browser smoke | `/documents` 打开并检索 | 页面渲染、文档卡片与命中结果可见 | `HAS_PAGE/HAS_DOC/HAS_RESULT/HAS_HIT=true` | ✓ |

### Phase 10: 文档库第二阶段起步（可插拔向量检索 + Agent 联动）
- **Status:** complete
- Actions taken:
  - 为 `party-docs` 增加可选 OpenAI-compatible embedding 配置与 dense score 叠加逻辑
  - 保持未配置 embedding 时仍走当前全文检索，不影响现有功能
  - 新增 `document-query-store`，让 `/documents` 页面可响应 Agent 下发的检索词
  - 扩展 `agent-dispatcher` 的 `set_filter` 作用域到 `documents`
  - 在 `party-api` runtime 中新增文档意图分支，接入真实文档查询并联动 `/documents`
- Files created/modified:
  - `party-docs/.env.example` (created)
  - `party-docs/app.py` (updated)
  - `party-docs/README.md` (updated)
  - `party-api/server.mjs` (updated)
  - `party-api/agent/runtime.mjs` (updated)
  - `party-api/agent/run-manager.mjs` (updated)
  - `party-ui/src/stores/document-query-store.ts` (created)
  - `party-ui/src/lib/agent-dispatcher.ts` (updated)
  - `party-ui/src/features/party-documents/index.tsx` (updated)
  - `findings.md` (updated)
  - `progress.md` (updated)

## Even More Test Results
| Test | Input | Expected | Actual | Status |
|------|-------|----------|--------|--------|
| `party-docs` health | `GET /health` | 返回 embedding 配置状态 | `embedding.enabled=false` | ✓ |
| 文档查询回归 | `人工智能学院党委 行动计划` | 在无 embedding 配置下继续命中 | 返回 pptx/txt/docx 片段 | ✓ |
| Agent 文档意图 API | `找一下党委工作要点文档` | 触发 `search_documents -> set_filter -> navigate_page(/documents)` | 事件链正确，返回文档概要 | ✓ |
