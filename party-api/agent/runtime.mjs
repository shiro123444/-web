import { generateMiniMaxStream } from './minimax-client.mjs'
import { taskReceipt, toolCall, textChunk, done } from './protocol.mjs'
import {
  navigatePage,
  showToast,
  emitGraphBatch,
  setFilter,
} from './frontend-actions.mjs'

const GRAPH_INTENT_PATTERN = /图谱|关系|支部|党委|书记|定位|查看|看看|展示|打开/
const MATERIALS_INTENT_PATTERN =
  /(找|查|检索).*(材料|政策|案例)|(材料|政策).*(找|查|检索)/
const DOCUMENTS_INTENT_PATTERN =
  /(找|查|检索|看看).*(文档|文件|纪要|报告|工作要点|ppt|excel|word|pdf)|(文档|文件|纪要|报告|工作要点|ppt|excel|word|pdf).*(找|查|检索|看看)/

const KEYWORD_TABLE = [
  { match: /人工智能|AI|智能\+?教育/i, keyword: '人工智能' },
  { match: /双创/, keyword: '双创' },
  { match: /组织生活/, keyword: '组织生活' },
  { match: /思政/, keyword: '思政' },
]

function extractMaterialsKeyword(prompt) {
  for (const { match, keyword } of KEYWORD_TABLE) {
    if (match.test(prompt)) return keyword
  }
  return ''
}

function extractDocumentQuery(prompt) {
  return String(prompt || '')
    .replace(/^(请|麻烦|帮我|请你|我想|我想找|带我|带我看|找一下|查一下|检索一下|看看)\s*/g, '')
    .replace(/(相关)?(文档|文件|材料|内容)$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function streamAssistantText({
  sendEvent,
  prompt,
  systemPrompt,
  fallbackText,
}) {
  try {
    for await (const chunk of generateMiniMaxStream({
      prompt,
      systemPrompt,
    })) {
      sendEvent(textChunk(chunk))
    }
  } catch {
    if (fallbackText) {
      sendEvent(textChunk(fallbackText))
    }
  }
}

async function runResolvedGraphIntent({
  runId,
  sendEvent,
  constraint,
  graphTarget,
  evidence,
  graphResolver,
}) {
  sendEvent(
    taskReceipt({
      runId,
      label: '党建智能助手',
      message: `正在联动示例图谱为您定位"${graphTarget.label}"`,
      steps: [
        { id: 'graph', label: '查询党建知识图谱', status: 'running' },
        { id: 'navigate', label: '跳转到图谱页', status: 'pending' },
        { id: 'focus', label: '聚焦目标节点', status: 'pending' },
      ],
      metadata: {
        graph_target: {
          matched_label: graphTarget.label,
          matched_score: graphTarget.score,
          matched_by: graphTarget.matchedBy,
          evidence_node_ids: evidence.nodes.map((node) => node.id),
          evidence_edge_types: [...new Set(evidence.edges.map((edge) => edge.type))],
        },
      },
    })
  )

  sendEvent(toolCall('query_knowledge_graph', 'completed'))
  sendEvent(showToast(`即将为您展示 "${graphTarget.label}"`, 'info'))
  sendEvent(
    emitGraphBatch({
      batchId: `graph-intent-${runId}`,
      steps: [
        { command: 'focus_node', target: graphTarget.nodeId },
        { command: 'open_panel', target: 'detail' },
      ],
    })
  )
  sendEvent(navigatePage('/graph'))

  await streamAssistantText({
    sendEvent,
    prompt: graphResolver.buildGroundedAnswerPrompt({
      constraint,
      match: graphTarget,
      evidence,
    }),
    systemPrompt:
      '你是高校党建智能助手。请严格基于给定图谱事实作答，回答要简洁、明确、自然，不要编造未提供的节点、关系或动作。',
    fallbackText: graphResolver.buildEvidenceFallback(graphTarget, evidence),
  })

  sendEvent(
    done({
      sessionId: runId,
      toolCallCount: 1,
      stopReason: 'completed',
    })
  )
}

async function runGraphMissIntent({
  runId,
  sendEvent,
  constraint,
}) {
  sendEvent(
    taskReceipt({
      runId,
      label: '党建智能助手',
      message: '正在尝试定位图谱目标',
      steps: [
        { id: 'graph', label: '查询党建知识图谱', status: 'running' },
        { id: 'answer', label: '返回定位结果', status: 'pending' },
      ],
      metadata: {
        graph_target: {
          entity_query: constraint.entityQuery,
          matched_label: null,
          matched_score: 0,
          matched_by: 'none',
          evidence_node_ids: [],
          evidence_edge_types: [],
        },
      },
    })
  )

  sendEvent(toolCall('query_knowledge_graph', 'completed'))
  sendEvent(
    textChunk(
      `暂未在图谱中定位到明确对象“${constraint.entityQuery || constraint.rawPrompt}”，当前不会自动跳转图谱页。可以换成更具体的组织、支部、人员或指标名称再试一次。`
    )
  )
  sendEvent(
    done({
      sessionId: runId,
      toolCallCount: 1,
      stopReason: 'completed',
    })
  )
}

async function runGraphIntent({
  runId,
  sendEvent,
  prompt,
  graphResolver,
}) {
  if (!graphResolver) {
    await runGraphMissIntent({
      runId,
      sendEvent,
      constraint: {
        rawPrompt: prompt,
        entityQuery: prompt,
      },
    })
    return
  }

  const constraint = graphResolver.extractGraphConstraint(prompt)
  const graphTarget = await graphResolver.resolveGraphTarget(constraint)

  if (!graphTarget) {
    await runGraphMissIntent({ runId, sendEvent, constraint })
    return
  }

  const evidence = await graphResolver.findEvidenceSubgraph(
    graphTarget,
    constraint
  )

  if (!evidence.centerNode || evidence.facts.length === 0) {
    await runGraphMissIntent({ runId, sendEvent, constraint })
    return
  }

  await runResolvedGraphIntent({
    runId,
    sendEvent,
    constraint,
    graphTarget,
    evidence,
    graphResolver,
  })
}

async function runMaterialsIntent({ runId, sendEvent, prompt }) {
  const keyword = extractMaterialsKeyword(prompt)
  const displayKeyword = keyword || '全部'

  sendEvent(
    taskReceipt({
      runId,
      label: '党建智能助手',
      message: `正在为您检索 "${displayKeyword}" 相关材料`,
      steps: [
        { id: 'materials', label: '检索示例材料', status: 'running' },
        { id: 'navigate', label: '跳转到材料库', status: 'pending' },
        { id: 'filter', label: '应用筛选条件', status: 'pending' },
      ],
    })
  )

  sendEvent(toolCall('search_materials', 'completed'))
  sendEvent(
    showToast(
      keyword ? `正在筛选 "${keyword}" 相关材料` : '正在打开材料库',
      'info'
    )
  )
  sendEvent(
    setFilter({
      scope: 'materials',
      filter: {
        keyword,
        matchField: keyword ? 'tags' : 'all',
      },
    })
  )
  sendEvent(navigatePage('/materials'))

  await streamAssistantText({
    sendEvent,
    prompt: keyword
      ? `你已经帮用户跳转到材料库，并筛选出“${keyword}”相关材料。请用简体中文在80字以内说明当前结果和下一步建议。`
      : '你已经帮用户打开材料库，但未设置关键词。请用简体中文在80字以内提示用户可以接下来怎么检索。',
    systemPrompt:
      '你是高校党建智能助手，回答要简洁、明确、自然，不要编造未执行的动作。',
    fallbackText: keyword
      ? `已为您在材料库中筛选 "${keyword}" 相关条目，标题、类型、标签都会参与匹配。可以继续在搜索框里微调关键词。`
      : '已为您打开材料库，当前未应用关键词筛选，可在搜索框输入想检索的词。',
  })

  sendEvent(
    done({
      sessionId: runId,
      toolCallCount: 1,
      stopReason: 'completed',
    })
  )
}

async function runDocumentsIntent({
  runId,
  sendEvent,
  prompt,
  queryDocuments,
}) {
  const documentQuery = extractDocumentQuery(prompt) || prompt
  const results = queryDocuments ? await queryDocuments(documentQuery, 5) : []

  if (!results || results.length === 0) {
    sendEvent(
      taskReceipt({
        runId,
        label: '党建智能助手',
        message: '正在检索上传文档',
        steps: [
          { id: 'documents', label: '检索上传文档', status: 'running' },
          { id: 'answer', label: '返回检索结果', status: 'pending' },
        ],
      })
    )
    sendEvent(toolCall('search_documents', 'completed'))
    sendEvent(
      textChunk(
        `暂未在已上传文档中检索到与“${prompt}”相关的片段。可以先上传 PDF、Word、Excel 或 PPT 文件后再试。`
      )
    )
    sendEvent(
      done({
        sessionId: runId,
        toolCallCount: 1,
        stopReason: 'completed',
      })
    )
    return
  }

  const topResults = results.slice(0, 3)
  const resultSummary = topResults
    .map((item) => `- ${item.document_title}：${item.content}`)
    .join('\n')

  sendEvent(
    taskReceipt({
      runId,
      label: '党建智能助手',
      message: '正在联动文档库为您检索相关片段',
      steps: [
        { id: 'documents', label: '检索上传文档', status: 'running' },
        { id: 'navigate', label: '跳转到文档库', status: 'pending' },
        { id: 'filter', label: '应用检索词', status: 'pending' },
      ],
    })
  )

  sendEvent(toolCall('search_documents', 'completed'))
  sendEvent(showToast(`已命中 ${results.length} 条文档结果`, 'info'))
  sendEvent(
    setFilter({
      scope: 'documents',
      filter: {
        query: documentQuery,
      },
    })
  )
  sendEvent(navigatePage('/documents'))

  await streamAssistantText({
    sendEvent,
    prompt: `用户检索词：${documentQuery}\n你已经帮用户跳转到文档库，并检索到以下文档片段：\n${resultSummary}\n请用简体中文在100字以内总结当前命中情况，并提示用户可以继续查看什么。`,
    systemPrompt:
      '你是高校党建智能助手。请严格基于给定文档片段总结，不要编造未提供的文件或内容。',
    fallbackText: `已为您在文档库中命中 ${results.length} 条结果，优先包含：${topResults
      .map((item) => item.document_title)
      .join('、')}。您可以继续在文档库查看详细片段。`,
  })

  sendEvent(
    done({
      sessionId: runId,
      toolCallCount: 1,
      stopReason: 'completed',
    })
  )
}

async function runTextOnlyFallback({ runId, sendEvent, prompt }) {
  sendEvent(
    taskReceipt({
      runId,
      label: '党建智能助手',
      message: '正在联动示例图谱与材料库生成建议',
      steps: [
        { id: 'graph', label: '查询党建知识图谱', status: 'running' },
        { id: 'materials', label: '检索示例材料', status: 'pending' },
        { id: 'answer', label: '生成建议', status: 'pending' },
      ],
    })
  )

  sendEvent(toolCall('query_knowledge_graph', 'completed'))
  sendEvent(toolCall('search_materials', 'completed'))

  await streamAssistantText({
    sendEvent,
    prompt,
    systemPrompt:
      '你是高校基层党建智能助手。请使用简体中文回答，风格务实、清晰、简洁，优先结合党建工作、知识图谱、材料库与申报场景给出建议。',
    fallbackText:
      '当前 AI 模型暂时繁忙，请稍后重试。我仍可继续为您处理图谱定位、材料筛选等页面联动操作。',
  })

  sendEvent(
    done({
      sessionId: runId,
      toolCallCount: 2,
      stopReason: 'completed',
    })
  )
}

export async function runAgentTurn({
  prompt,
  sendEvent,
  runId,
  graphResolver,
  queryDocuments,
}) {
  const effectiveRunId = runId || `party-${Date.now()}`
  const text = String(prompt || '')
  const constraint = graphResolver?.extractGraphConstraint?.(text) || null

  if (MATERIALS_INTENT_PATTERN.test(text)) {
    await runMaterialsIntent({ runId: effectiveRunId, sendEvent, prompt: text })
    return
  }

  if (DOCUMENTS_INTENT_PATTERN.test(text)) {
    await runDocumentsIntent({
      runId: effectiveRunId,
      sendEvent,
      prompt: text,
      queryDocuments,
    })
    return
  }

  const hasGraphIntent =
    GRAPH_INTENT_PATTERN.test(text) ||
    Boolean(constraint?.intentHint) ||
    Boolean(constraint?.typeHint)

  if (hasGraphIntent) {
    await runGraphIntent({
      runId: effectiveRunId,
      sendEvent,
      prompt: text,
      graphResolver,
    })
    return
  }

  await runTextOnlyFallback({ runId: effectiveRunId, sendEvent, prompt: text })
}
