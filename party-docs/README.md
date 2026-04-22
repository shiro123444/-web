# party-docs

轻量文档摄取与检索 sidecar。

## 当前能力

- 文档 ingest：`pdf / docx / pptx / xlsx / txt / md`
- 结构化切分：按页、标题、幻灯片、工作表等基础结构拆分
- 检索：`SQLite FTS + LIKE fallback + 轻量打分`
- 可选语义检索：配置 OpenAI-compatible embeddings 后，自动叠加 dense 分数

## 启动

```bash
python3 -m pip install -r requirements.txt
python3 -m uvicorn app:app --host 127.0.0.1 --port 9080
```

## 可选 embedding 配置

复制 `.env.example` 后可选填写：

- `PARTY_DOCS_EMBED_BASE_URL`
- `PARTY_DOCS_EMBED_MODEL`
- `PARTY_DOCS_EMBED_API_KEY`
- `PARTY_DOCS_EMBED_TIMEOUT_SEC`

未配置时仍可正常使用全文检索。

## 接口

- `GET /health`
- `POST /ingest`
- `POST /query`
- `DELETE /documents/{document_id}`
