import cors from 'cors'
import express from 'express'
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import multer from 'multer'
import neo4j from 'neo4j-driver'
import { fileURLToPath } from 'url'
import { loadLocalEnv } from './agent/env.mjs'
import { createGraphResolver } from './agent/graph-resolver.mjs'
import { sendEvent } from './agent/protocol.mjs'
import { documentStore, getDocumentUploadsDir } from './document-store.mjs'
import { runAgentTurn } from './agent/runtime.mjs'
import { runStore } from './agent/run-store.mjs'
import { RunManager } from './agent/run-manager.mjs'

loadLocalEnv(fileURLToPath(new URL('.', import.meta.url)))

const app = express()
const PORT = Number(process.env.PORT || 4300)
const DOCS_SERVICE_URL = process.env.DOCS_SERVICE_URL || 'http://127.0.0.1:9080'
const NEO4J_URI = process.env.NEO4J_URI || 'bolt://127.0.0.1:7687'
const NEO4J_USER = process.env.NEO4J_USERNAME || 'neo4j'
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || 'password123'

const driver = neo4j.driver(
  NEO4J_URI,
  neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD),
  { disableLosslessIntegers: true }
)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
})

app.use(cors())
app.use(express.json())

const demoMaterials = [
  {
    id: 'mat-01',
    title: '教育部“人工智能+教育”行动计划解读',
    type: '政策法规',
    status: '已入库',
    updatedAt: '2026-04-20',
    tags: ['人工智能', '教育数字化', '政策'],
  },
  {
    id: 'mat-02',
    title: '高校基层党建数智化综合分析报告',
    type: '研究报告',
    status: '已切片',
    updatedAt: '2026-04-19',
    tags: ['基层党建', '数智化', '综合分析'],
  },
  {
    id: 'mat-03',
    title: '第五批党建双创培育工作任务清单',
    type: '任务督办',
    status: '待审阅',
    updatedAt: '2026-04-18',
    tags: ['双创', '督办', '院系党委'],
  },
  {
    id: 'mat-04',
    title: '人工智能学院党委示例会议纪要',
    type: '党务文书',
    status: '示例数据',
    updatedAt: '2026-04-17',
    tags: ['会议纪要', '三重一大', '示例'],
  },
]

const demoTools = {
  packages: [
    {
      name: 'party-core',
      tools: [
        { name: 'query_knowledge_graph', description: '查询党建知识图谱' },
        { name: 'search_materials', description: '检索政策和案例材料' },
        { name: 'search_documents', description: '检索上传文档片段' },
        { name: 'draft_party_doc', description: '辅助起草纪要/方案/申报材料' },
      ],
    },
  ],
}

async function runQuery(query, params = {}) {
  const session = driver.session()
  try {
    return await session.run(query, params)
  } finally {
    await session.close()
  }
}

function mapStoredDocument(document) {
  return {
    id: document.id,
    title: document.title,
    description: document.description,
    file_type: document.fileType,
    file_size: document.fileSize,
    source: document.source,
    status: document.status,
    is_indexed: document.isIndexed,
    chunks_count: document.chunksCount,
    extraction_method: document.extractionMethod,
    uploaded_by: document.uploadedBy,
    created_at: document.createdAt,
    updated_at: document.updatedAt,
    error_message: document.errorMessage,
  }
}

async function fetchDocsService(pathname, options = {}) {
  const response = await fetch(`${DOCS_SERVICE_URL}${pathname}`, options)
  if (!response.ok) {
    const body = await response.text()
    throw new Error(`docs service error ${response.status}: ${body}`)
  }
  return response
}

async function queryUploadedDocuments(query, limit = 5) {
  const response = await fetchDocsService('/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      limit,
      uploaded_by: 'admin@party.local',
    }),
  })
  return response.json()
}

async function triggerDocumentIngest(documentId) {
  const document = documentStore.getDocument(documentId)
  if (!document) return

  try {
    documentStore.updateDocument(document.id, {
      status: 'indexing',
      errorMessage: '',
    })

    const response = await fetchDocsService('/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        document_id: document.id,
        file_path: document.filePath,
        metadata: {
          title: document.title,
          description: document.description,
          file_type: document.fileType,
          uploaded_by: document.uploadedBy,
        },
      }),
    })

    const payload = await response.json()
    documentStore.updateDocument(document.id, {
      status:
        payload.status === 'completed'
          ? 'indexed'
          : payload.status === 'no_chunks'
            ? 'no_chunks'
            : 'index_failed',
      isIndexed: payload.status === 'completed',
      chunksCount: Number(payload.chunks_created || 0),
      extractionMethod: payload.extraction_method || '',
      errorMessage:
        payload.status === 'completed'
          ? ''
          : '文档解析后未生成可检索内容',
    })
  } catch (error) {
    documentStore.updateDocument(document.id, {
      status: 'index_failed',
      isIndexed: false,
      errorMessage: String(error),
    })
  }
}

const graphResolver = createGraphResolver({
  runQuery,
  ttlMs: 30_000,
})

const runManager = new RunManager({
  runAgentTurn,
  buildAnswer: buildAssistantAnswer,
  graphResolver,
  queryDocuments: queryUploadedDocuments,
})

async function seedDemoGraph() {
  await runQuery(`
    MERGE (school:Org {id:'org-school'})
    SET school.name = '武汉某高校党委', school.kind = '学校党委'
    MERGE (college:Org {id:'org-ai'})
    SET college.name = '人工智能学院党委', college.kind = '二级院系党委'
    MERGE (branch:Branch {id:'branch-teacher-1'})
    SET branch.name = '教师第一党支部'
    MERGE (secretary:Person {id:'person-zhang'})
    SET secretary.name = '张明', secretary.role = '党委书记'
    MERGE (organizer:Person {id:'person-li'})
    SET organizer.name = '李华', organizer.role = '组织员'
    MERGE (policy:Policy {id:'policy-ai-edu'})
    SET policy.name = '“人工智能+教育”行动计划'
    MERGE (project:Project {id:'project-double-create'})
    SET project.name = '第五批党建双创培育'
    MERGE (activity:Activity {id:'activity-theme-day'})
    SET activity.name = '“AI+党建融合”主题党日'
    MERGE (indicator:Indicator {id:'indicator-coverage'})
    SET indicator.name = '组织生活覆盖率'
    MERGE (material:Material {id:'material-policy-pack'})
    SET material.name = '政策法规与案例材料包'
    MERGE (assistant:Capability {id:'cap-agent'})
    SET assistant.name = '党建智能助手'

    MERGE (school)-[:GOVERNS]->(college)
    MERGE (college)-[:HAS_BRANCH]->(branch)
    MERGE (secretary)-[:LEADS]->(college)
    MERGE (organizer)-[:COORDINATES]->(branch)
    MERGE (policy)-[:GUIDES]->(project)
    MERGE (project)-[:DRIVES]->(activity)
    MERGE (activity)-[:GENERATES]->(indicator)
    MERGE (material)-[:SUPPORTS]->(project)
    MERGE (assistant)-[:SUPPORTS]->(branch)
    MERGE (assistant)-[:READS]->(material)
    MERGE (assistant)-[:REFERENCES]->(policy)
  `)
}

async function ensureGraphIndexes() {
  await runQuery(`
    CREATE FULLTEXT INDEX party_graph_nodes IF NOT EXISTS
    FOR (n:Org|Branch|Person|Policy|Project|Activity|Indicator|Material|Capability)
    ON EACH [n.name, n.kind, n.role]
  `)
}

async function fetchGraph() {
  const nodeResult = await runQuery(`
    MATCH (n)
    WHERE n.id IS NOT NULL
    RETURN n
  `)
  const relResult = await runQuery(`
    MATCH (a)-[r]->(b)
    WHERE a.id IS NOT NULL AND b.id IS NOT NULL
    RETURN a.id AS sourceId, b.id AS targetId, type(r) AS relType
  `)

  const nodes = nodeResult.records.map((record) => {
    const node = record.get('n')
    return {
      id: node.properties.id,
      label: node.properties.name,
      type: node.labels[0] || 'Node',
      detail: node.properties.kind || node.properties.role || '',
    }
  })

  const nodeIds = new Set(nodes.map((node) => node.id))
  const links = relResult.records
    .map((record, index) => ({
      id: `rel-${index}`,
      source: record.get('sourceId'),
      target: record.get('targetId'),
      type: record.get('relType'),
    }))
    .filter((link) => nodeIds.has(link.source) && nodeIds.has(link.target))

  return { nodes, links }
}

export function buildAssistantAnswer(prompt) {
  const lower = String(prompt || '').toLowerCase()
  if (lower.includes('双创')) {
    return '当前示例图谱显示，“第五批党建双创培育”由“人工智能+教育行动计划”指导，材料包为其提供支撑，建议优先围绕品牌项目、过程留痕和成果展示三项工作推进。'
  }
  if (lower.includes('组织生活')) {
    return '示例数据里，“教师第一党支部”已与“AI+党建融合主题党日”和“组织生活覆盖率”指标相连，说明这套底层可以同时承接活动管理和质效评价。'
  }
  if (lower.includes('知识图谱') || lower.includes('图谱')) {
    return '当前示例 Neo4j 图谱已经打通了组织、政策、项目、活动、指标和能力节点，前端可直接用于关系可视化、路径解释和智能助手引用。'
  }
  return '这是党建智能助手的示例链路：先检索图谱与材料，再给出纪要、申报或督办建议。当前返回的是演示数据，但协议和图谱通路已经可以直接替换为真实数据。'
}

app.get('/api/health', async (_req, res) => {
  try {
    await runQuery('RETURN 1 AS ok')
    res.json({ ok: true, neo4j: 'connected' })
  } catch (error) {
    res.status(500).json({ ok: false, error: String(error) })
  }
})

app.get('/api/party/materials', (_req, res) => {
  res.json(demoMaterials)
})

app.get('/api/documents', (_req, res) => {
  res.json(documentStore.listDocuments().map(mapStoredDocument))
})

app.post('/api/documents/upload', upload.single('file'), async (req, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ error: 'file required' })
    return
  }

  const extension = path.extname(file.originalname || '').toLowerCase()
  const allowedExtensions = new Set([
    '.pdf',
    '.docx',
    '.pptx',
    '.xlsx',
    '.txt',
    '.md',
  ])

  if (!allowedExtensions.has(extension)) {
    res.status(400).json({ error: 'unsupported file type' })
    return
  }

  const documentId = randomUUID()
  const title =
    String(req.body?.title || '').trim() ||
    path.basename(file.originalname, extension)
  const savePath = path.join(
    getDocumentUploadsDir(),
    `${documentId}${extension}`
  )
  fs.writeFileSync(savePath, file.buffer)

  const now = new Date().toISOString()
  const document = documentStore.createDocument({
    id: documentId,
    title,
    description: String(req.body?.description || ''),
    fileType: extension.slice(1),
    fileSize: file.size,
    source: 'upload',
    status: 'uploaded',
    isIndexed: false,
    chunksCount: 0,
    extractionMethod: '',
    uploadedBy: 'admin@party.local',
    createdAt: now,
    updatedAt: now,
    errorMessage: '',
    filePath: savePath,
  })

  void triggerDocumentIngest(document.id)

  res.status(201).json(mapStoredDocument(document))
})

app.post('/api/documents/query', async (req, res) => {
  const query = String(req.body?.query || '').trim()
  const limit = Math.min(Math.max(Number(req.body?.limit || 8), 1), 20)
  if (!query) {
    res.status(400).json({ error: 'query required' })
    return
  }

  try {
    const response = await fetchDocsService('/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        limit,
        uploaded_by: 'admin@party.local',
      }),
    })
    const payload = await response.json()
    res.json(payload)
  } catch (error) {
    const fallback = documentStore
      .listDocuments()
      .filter((item) =>
        [item.title, item.description, item.fileType]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      )
      .slice(0, limit)
      .map((item) => ({
        document_id: item.id,
        document_title: item.title,
        content: item.description || `${item.title} 已上传，可稍后重试检索。`,
        location: null,
        heading: null,
        file_type: item.fileType,
        score: 0.15,
      }))
    if (fallback.length > 0) {
      res.json(fallback)
      return
    }
    res.status(502).json({ error: String(error) })
  }
})

app.get('/api/documents/:id/download', (req, res) => {
  const document = documentStore.getDocument(req.params.id)
  if (!document) {
    res.status(404).json({ error: 'document not found' })
    return
  }
  if (!document.filePath || !fs.existsSync(document.filePath)) {
    res.status(404).json({ error: 'document file missing' })
    return
  }
  res.download(document.filePath, `${document.title}.${document.fileType}`)
})

app.delete('/api/documents/:id', async (req, res) => {
  const removed = documentStore.deleteDocument(req.params.id)
  if (!removed) {
    res.status(404).json({ error: 'document not found' })
    return
  }

  try {
    if (removed.filePath && fs.existsSync(removed.filePath)) {
      fs.unlinkSync(removed.filePath)
    }
    await fetch(`${DOCS_SERVICE_URL}/documents/${removed.id}`, {
      method: 'DELETE',
    }).catch(() => {})
  } catch {}

  res.json({ ok: true, id: removed.id })
})

app.get('/api/party/overview', async (_req, res) => {
  const graph = await fetchGraph()
  res.json({
    cards: [
      { label: '图谱节点', value: graph.nodes.length, hint: '组织、政策、项目、活动、指标' },
      { label: '图谱关系', value: graph.links.length, hint: '关系已从 Neo4j 实时读取' },
      { label: '材料条目', value: demoMaterials.length, hint: '当前为示例材料库' },
      { label: 'Agent 工具', value: 4, hint: '问答、材料检索、文档检索、文书辅助' },
    ],
    timeline: [
      { title: '示例党建图谱已写入 Neo4j', time: '刚刚' },
      { title: '党建助手协议流已准备完毕', time: '1 分钟前' },
      { title: '材料库示例数据已挂载', time: '2 分钟前' },
    ],
  })
})

app.get('/api/party/graph', async (_req, res) => {
  try {
    const graph = await fetchGraph()
    res.json(graph)
  } catch (error) {
    res.status(500).json({ error: String(error) })
  }
})

app.get('/api/agent/public/tools', (_req, res) => {
  res.json(demoTools)
})

app.post('/api/agent/runs', (req, res) => {
  const prompt = String(req.body?.prompt || '').trim()
  const source = String(req.body?.source || 'global_launcher')
  if (!prompt) {
    res.status(400).json({ error: 'prompt required' })
    return
  }

  const { runId } = runManager.startRun({ prompt, source })
  res.status(202).json({ run_id: runId, status: 'queued' })
})

app.get('/api/agent/runs', (req, res) => {
  const limit = Number(req.query.limit || 20)
  res.json({ runs: runStore.listRuns(limit) })
})

app.get('/api/agent/runs/:runId', (req, res) => {
  const run = runStore.getRun(req.params.runId)
  if (!run) {
    res.status(404).json({ error: 'run not found' })
    return
  }
  res.json(run)
})

app.get('/api/agent/runs/:runId/stream', (req, res) => {
  const runId = req.params.runId
  const run = runStore.getRun(runId)
  if (!run) {
    res.status(404).json({ error: 'run not found' })
    return
  }

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')

  for (const event of run.events) {
    sendEvent(res, event)
  }

  if (run.status === 'completed' || run.status === 'failed') {
    res.end()
    return
  }

  const unsubscribe = runStore.subscribe(runId, (event) => {
    sendEvent(res, event)
    if (event.type === 'done' || event.type === 'error') {
      unsubscribe()
      res.end()
    }
  })

  req.on('close', () => {
    unsubscribe()
  })
})

app.post('/api/agent/public/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')

  try {
    await runAgentTurn({
      prompt: req.body?.prompt || '',
      sendEvent: (event) => sendEvent(res, event),
      graphResolver,
      queryDocuments: queryUploadedDocuments,
    })
  } catch (error) {
    sendEvent(res, { type: 'error', message: String(error) })
  } finally {
    res.end()
  }
})

async function start() {
  await seedDemoGraph()
  await ensureGraphIndexes()
  app.listen(PORT, () => {
    console.log(`party-api listening on http://127.0.0.1:${PORT}`)
  })
}

start().catch((error) => {
  console.error('Failed to start party-api', error)
  process.exit(1)
})
