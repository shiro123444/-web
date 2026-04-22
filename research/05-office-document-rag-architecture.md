# 办公文档 RAG 架构设计（参考 Hermes / PathMind）

## 1. 结论先行

如果后续用户会持续上传 `PDF / Word / Excel / PowerPoint` 等办公文件，我们需要建设正式的文档 RAG 能力，但不应该直接照搬 Hermes 或 PathMind 的现有实现。

最合适的方向是：

- 保留当前 `party-ui + party-api + Neo4j + SSE frontend_action` 主架构
- 新增一个 **Python 文档摄取 sidecar**
- 解析层优先采用 **Docling** 或 **Unstructured**
- 第一阶段先做：
  - 上传
  - 异步解析
  - 结构化切分
  - 元数据索引
  - 全文/向量混合检索
- 第二阶段再按规模引入：
  - rerank
  - 独立向量检索引擎
  - graph + docs 联合回答

一句话判断：

- `Hermes` 适合借鉴 **能力模块化与检索策略思想**
- `PathMind` 适合借鉴 **上传 → ingest → query 的产品工作流**
- 我们应该做一个 **比 PathMind 更完整支持 Office 文档、但比它更轻的版本**

---

## 2. Hermes 与 PathMind 在文档/RAG 这一块的真实情况

## 2.1 Hermes：更像技能生态，不是文档 RAG 产品

Hermes 这一块更多是“能力/技能”而非主产品链路：

- 文档/OCR 技能：
  [ocr-and-documents/SKILL.md](/home/shiro/Projects/hermes-agent/skills/productivity/ocr-and-documents/SKILL.md)
- 向量数据库技能说明：
  [vector-databases/DESCRIPTION.md](/home/shiro/Projects/hermes-agent/skills/mlops/vector-databases/DESCRIPTION.md)
- 混合检索实现：
  [retrieval.py](/home/shiro/Projects/hermes-agent/plugins/memory/holographic/retrieval.py)

Hermes 的优点：

- 文档处理能力高度模块化
- 检索思路灵活，明确采用多阶段策略
- `FTS5 + Jaccard + trust weighting + HRR` 的混合检索思想值得借鉴

Hermes 的不足：

- 没有我看到的主系统级“上传 → 异步 ingest → 索引状态 → 权限过滤 → 查询 API”完整链路
- 更适合作为通用 Agent / skill 平台，不适合作为我们的办公文档产品模板

结论：

- **参考它的“怎么拆能力”**
- **不要把它当成办公文档 RAG 成品**

## 2.2 PathMind：已经有产品工作流，但本质是 PDF-first RAG

PathMind 已经真正做了文档 RAG 主链路：

- RAG API：
  [rag_routes.py](/home/shiro/Projects/PathMind-AI/server-py/app/api/rag_routes.py)
- 核心服务：
  [rag_service.py](/home/shiro/Projects/PathMind-AI/server-py/app/services/rag_service.py)
- 文本提取：
  [extractor.py](/home/shiro/Projects/PathMind-AI/server-py/app/rag/extractor.py)
- 固定 chunk：
  [chunker.py](/home/shiro/Projects/PathMind-AI/server-py/app/rag/chunker.py)
- 结构化 chunk：
  [smart_chunker.py](/home/shiro/Projects/PathMind-AI/server-py/app/rag/smart_chunker.py)
- embedding：
  [embedding.py](/home/shiro/Projects/PathMind-AI/server-py/app/rag/embedding.py)
- 缓存：
  [cache_service.py](/home/shiro/Projects/PathMind-AI/server-py/app/services/cache_service.py)
- Go 上传入口：
  [document_handler.go](/home/shiro/Projects/PathMind-AI/server-go/internal/handler/document_handler.go)
- 前端上传/query：
  [api.ts](/home/shiro/Projects/PathMind-AI/src/services/api.ts)
  [DocumentsPage.tsx](/home/shiro/Projects/PathMind-AI/src/pages/DocumentsPage.tsx)

PathMind 的优点：

- 有完整工作流：上传、异步 ingest、查询、前端页
- 有 `text-first / vision-fallback`
- 有 embedding cache / rag query cache
- 有关键词 fallback
- 有二阶段 rerank

PathMind 的关键问题：

- 上传层允许 `.pdf/.docx/.pptx/.txt/.md`
- 但解析层核心仍是 `extract_pdf()`，即真正成熟的是 PDF
- `DocumentsPage` 当前也只允许上传 PDF
- 没有看到 Excel 专门解析 / 表格语义化切分 / sheet-aware 检索

结论：

- **参考它的工作流**
- **不要直接继承它当前的解析层**

---

## 3. 外部官方资料给出的判断

## 3.1 Docling 适合做 Office-first 解析层

Docling 官方资料明确支持多种办公文档输入：

- 支持 `PDF / DOCX / XLSX / PPTX / HTML / Markdown / CSV / 图片 / 音视频`
- 支持统一中间表示 `DoclingDocument`
- 支持导出 `Markdown / HTML / JSON / Text / DocTags`

参考：

- Supported formats:
  https://docling-project.github.io/docling/usage/supported_formats/
- 项目文档首页：
  https://docling-project.github.io/docling/

这对我们非常重要，因为它意味着：

- 我们不需要像 PathMind 一样自己先写一套 `pdf-only` 提取器再慢慢扩 Office
- 可以一开始就围绕统一文档表示构建切分与索引

## 3.2 Unstructured 适合作为备选或兼容方案

Unstructured 官方支持：

- `pdf/doc/docx/ppt/pptx/xls/xlsx/html/md/xml/txt` 等多类型文件
- 强调先 `partition`，再 `chunk`

参考：

- Supported file types:
  https://docs.unstructured.io/open-source/introduction/supported-file-types
- Quick start:
  https://docs.unstructured.io/open-source/introduction/quick-start

这意味着：

- 如果 Docling 在中文 Office 文档的某些角落场景不稳定，可以用 Unstructured 作为兼容型备用
- 但不建议一开始双引擎并行，先定主引擎即可

## 3.3 pgvector 适合第一期，Qdrant 适合规模上来之后

pgvector 官方文档当前已经支持：

- HNSW
- IVFFlat
- iterative index scans
- 与 Postgres 原生事务、过滤、JOIN 结合

参考：

- https://github.com/pgvector/pgvector

Qdrant 官方当前更适合：

- hybrid retrieval
- reranking
- multi-vector
- 大规模向量检索独立部署

参考：

- https://qdrant.tech/documentation/advanced-tutorials/reranking-hybrid-search/

因此判断是：

- **第一期优先 pgvector**
- **文档量和检索复杂度明显上来后，再评估 Qdrant**

---

## 4. 我们系统最适合的最终形态

## 4.1 总体架构

建议架构如下：

`party-ui`
→ 上传文件、发起检索、展示结果

`party-api`（Node / Express）
→ 用户接口层、任务编排层、Agent runtime、SSE、权限与路由

`doc-ingest-service`（Python sidecar）
→ 文档解析、结构化切分、embedding、索引写入

`PostgreSQL + pgvector`
→ 文档块、元数据、向量、查询缓存键依赖字段

`Neo4j`
→ 知识图谱、实体关系、图谱联动

`Redis`
→ embedding cache、query cache、ingest 任务状态缓存

## 4.2 服务边界

### `party-api` 负责

- 文件上传 API
- 文档元数据 CRUD
- 查询 API
- Agent 路由
- 将“图谱问题”和“文档问题”进行任务分发
- 把文档检索结果进一步转化为页面动作或答案

### `doc-ingest-service` 负责

- 识别文件类型
- 调用 Docling 主解析链
- 格式感知 chunking
- embedding 生成
- 写入 `document_chunks`
- 回传 ingest 状态

### 为什么这样拆

- 避免把 Office 解析和模型依赖塞进 Node 服务
- 与现有 `party-api` 的轻量运行时保持隔离
- 后续更容易替换解析器、embedding 模型、rerank 模型

---

## 5. 第一阶段该怎么做

## 5.1 上传支持范围

第一阶段建议明确支持：

- `.pdf`
- `.docx`
- `.pptx`
- `.xlsx`
- `.txt`
- `.md`

这里和 PathMind 不同：

- 我们不做“上传层说支持，解析层实际不支持”
- 每个类型都必须有明确解析策略才开放给用户

## 5.2 解析策略

### PDF

- 首选 Docling 结构化解析
- 保留 OCR/视觉兜底

### DOCX

- 用 Docling 的统一转换链
- 不走 OCR

### PPTX

- 每页幻灯片作为自然切分单位
- 保留标题、正文、备注信息

### XLSX

- 以 `sheet` 为一级边界
- 每个表/区域作为二级 chunk
- 必要时为表格生成轻量 textual summary

### TXT / MD

- 按标题和段落切

## 5.3 切分策略

不要做“所有文档统一 500 token 硬切”。

推荐做“格式感知切分”：

- PDF / DOCX：章节标题 + 段落 + 表格
- PPTX：slide + notes
- XLSX：sheet + table/range
- TXT / MD：heading + paragraph

每个 chunk 必须带元数据：

- `document_id`
- `chunk_index`
- `file_type`
- `page_number / slide_number / sheet_name`
- `heading_path`
- `chunk_type`
- `uploaded_by`
- `created_at`
- `extraction_method`

## 5.4 检索策略

第一阶段建议用：

- 关键词 / 全文检索
- 向量检索
- 结果融合

不建议第一阶段就上独立 rerank 模型作为硬依赖。

更合适的顺序是：

1. 先把召回做稳
2. 再根据实际误召回情况决定是否接入 rerank

## 5.5 Agent 层接法

当前系统已经有：

- 图谱联动
- 材料联动
- SSE 结构化事件

所以文档 RAG 应该接成新的工具能力，而不是新的产品孤岛。

建议新增三类工具：

- `search_documents`
- `get_document_excerpt`
- `open_document_result`

Agent 运行时路由规则：

- 问图谱对象：走 Neo4j 图谱链
- 问上传材料内容：走文档检索链
- 两者都相关：先检索文档，再尝试把命中的实体映射回图谱

---

## 6. 要不要 rerank

结论：**第一阶段可以不强制上，第二阶段很可能需要。**

## 6.1 什么时候不急着上

- 文档量还不大
- 用户问题大多是精确名词查询
- 解析和切分还没稳定

## 6.2 什么时候该上

- chunk 数明显增长
- 多文档、多同义表达、跨表格内容增多
- 用户开始反馈“能召回，但排序不对”
- Excel/PPT 检索噪声增大

## 6.3 对速度的影响

rerank 通常提升相关性，不提升速度。

它会增加一层额外计算，所以：

- 真正提升速度的是：解析质量、chunk 粒度、索引结构、缓存
- rerank 是质量优化，不是性能优化

---

## 7. 推荐技术选择

## 第一阶段推荐

- 解析器：`Docling`
- 备用解析器：`Unstructured`
- 向量存储：`PostgreSQL + pgvector`
- 缓存：`Redis`
- 编排：沿用 `party-api`
- 图谱：沿用 `Neo4j`

原因：

- 与当前系统最贴合
- 改动最可控
- 依赖最少
- 对 Office 格式支持比 PathMind 当前实现完整

## 第二阶段再评估

- rerank 模型
- Qdrant
- graph + doc 混合召回
- 结果解释与命中依据日志

---

## 8. 明确不建议现在做的事

- 不建议直接复制 PathMind 的 `PDF-first` 解析层
- 不建议一开始就上 Qdrant + rerank + 多向量
- 不建议把 Office 解析直接塞进 `party-api`
- 不建议先讨论“最强 embedding 模型”，而忽略上传、切分和元数据建模

---

## 9. 对当前系统的最优雅落地顺序

### Phase 1

- 新增文档上传元数据接口
- 引入 Python 文档摄取 sidecar
- 打通 `upload -> async ingest -> indexed`

### Phase 2

- Docling 解析 + 格式感知 chunking
- 存 `document_chunks` + 元数据
- 接全文/关键词检索

### Phase 3

- 接 embedding + pgvector
- 接统一文档查询接口
- 接 Agent `search_documents` 工具

### Phase 4

- 根据真实数据量和检索质量再加：
  - rerank
  - hybrid fusion
  - graph + docs 联合推理

---

## 10. 最终建议

最适合我们的不是：

- 复制 Hermes 的技能式文档处理
- 也不是照搬 PathMind 当前的 PDF-first RAG

而是：

- 参考 Hermes 的 **能力边界和多阶段检索思想**
- 参考 PathMind 的 **上传/ingest/query 工作流**
- 解析层直接采用 **Docling-first、Unstructured-backup**
- 存储层第一阶段用 **pgvector**，后续按规模再评估 **Qdrant**

这样做出来的文档能力会同时满足：

- 对办公文件足够友好
- 与当前 Agent Runtime 足够贴合
- 对未来扩展足够轻盈
