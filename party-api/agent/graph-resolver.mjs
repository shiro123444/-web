const DEFAULT_CACHE_TTL_MS = 30_000
const MATCH_THRESHOLD = 72
const DEFAULT_FULLTEXT_LIMIT = 12

const LEADING_NOISE_PATTERNS = [
  /^(请|麻烦|帮我|请你|我想|我想要|我想看|我需要)+/,
  /^(带我看看?|带我看一下|帮我看看?|帮我看一下|给我看看?|帮我在图谱里看看?|帮我在图谱里看)/,
  /^(在图谱里看看?|在图谱里看|图谱里看看?|图谱里看)/,
  /^(查看一下|查看|看下|看看|定位一下|定位|展示一下|展示|打开一下|打开)/,
]

const TRAILING_NOISE_PATTERNS = [
  /(的)?关系图谱$/,
  /(的)?关系$/,
  /(的)?图谱$/,
  /(的信息|详情|情况|内容)$/,
  /(怎么提升|如何提升|怎么推进|如何推进|怎么做|怎么办|是什么|有哪些)$/,
  /(呢|呀|吗|吧)$/,
]

const RELATION_HINT_TABLE = [
  { match: /上级党委|学校党委/, value: '上级党委' },
  { match: /支部/, value: '支部' },
  { match: /书记|组织员/, value: '书记' },
  { match: /材料|材料包/, value: '材料' },
  { match: /活动|主题党日/, value: '活动' },
  { match: /项目|双创/, value: '项目' },
  { match: /指标|覆盖率/, value: '指标' },
]

const RELATION_TYPE_LABELS = {
  GOVERNS: '管理',
  HAS_BRANCH: '下设支部',
  LEADS: '负责',
  COORDINATES: '协调',
  GUIDES: '指导',
  DRIVES: '推动',
  GENERATES: '生成',
  SUPPORTS: '支撑',
  READS: '读取',
  REFERENCES: '引用',
}

const TYPE_HINT_RULES = [
  { match: /党委|学院|学校|院系/, type: 'Org' },
  { match: /支部/, type: 'Branch' },
  { match: /书记|组织员|老师|主任|委员|张明|李华/, type: 'Person' },
  { match: /覆盖率|指标/, type: 'Indicator' },
  { match: /政策|行动计划/, type: 'Policy' },
  { match: /活动|主题党日/, type: 'Activity' },
  { match: /材料|材料包/, type: 'Material' },
  { match: /双创|项目|培育/, type: 'Project' },
  { match: /助手|能力/, type: 'Capability' },
]

const FULLTEXT_ESCAPE_PATTERN = /[+\-!(){}\[\]^"~*?:\\/|&]/g

function trimRepeatedWhitespace(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeFulltextTerm(value) {
  return String(value || '').replace(FULLTEXT_ESCAPE_PATTERN, '\\$&')
}

export function normalizeGraphText(value) {
  return trimRepeatedWhitespace(
    String(value || '')
      .toLowerCase()
      .replace(/[“”"'`‘’]/g, '')
      .replace(/[（）()\[\]【】]/g, ' ')
      .replace(/[，。！？、：；,.!?;:+\-_/\\|]/g, ' ')
      .replace(/\s+/g, '')
  )
}

function cleanupGraphQuery(value) {
  let next = trimRepeatedWhitespace(value)

  for (const pattern of LEADING_NOISE_PATTERNS) {
    next = next.replace(pattern, '')
  }

  for (const pattern of TRAILING_NOISE_PATTERNS) {
    next = next.replace(pattern, '')
  }

  return trimRepeatedWhitespace(next)
}

function detectTypeHint(text) {
  for (const rule of TYPE_HINT_RULES) {
    if (rule.match.test(text)) return rule.type
  }
  return null
}

export function extractGraphConstraint(prompt) {
  const rawPrompt = trimRepeatedWhitespace(prompt)
  const sanitized = trimRepeatedWhitespace(
    rawPrompt.replace(/[“”"'`‘’]/g, '').replace(/[？?！!]/g, '')
  )
  const intentHint = /图谱|关系|定位|查看|看看|展示|打开|带我看/.test(rawPrompt)
    ? 'graph_lookup'
    : null
  const relationHint =
    RELATION_HINT_TABLE.find(({ match }) => match.test(rawPrompt))?.value || null
  let entityQuery = cleanupGraphQuery(sanitized) || sanitized

  if (relationHint) {
    entityQuery = trimRepeatedWhitespace(
      entityQuery
        .replace(new RegExp(`的${relationHint}$`), '')
        .replace(
          relationHint === '书记' ? /$/ : new RegExp(`${relationHint}$`),
          ''
        )
    )
  }

  return {
    rawPrompt,
    entityQuery,
    intentHint,
    relationHint,
    typeHint: detectTypeHint(entityQuery || rawPrompt),
  }
}

function buildGraphAliases(node) {
  const aliases = new Set()
  const name = trimRepeatedWhitespace(node.name)
  const kind = trimRepeatedWhitespace(node.kind)
  const role = trimRepeatedWhitespace(node.role)

  if (name) aliases.add(name)
  if (node.type === 'Org' && name.endsWith('党委')) {
    aliases.add(name.slice(0, -2))
  }
  if (kind) aliases.add(kind)
  if (role) aliases.add(role)
  if (node.type === 'Person') {
    if (name && role) aliases.add(`${name}${role}`)
    if (name && role === '党委书记') aliases.add(`${name}书记`)
  }

  return [...aliases]
    .map((alias) => normalizeGraphText(alias))
    .filter(Boolean)
}

function buildConstraintAliases(constraint) {
  const aliases = new Set()
  const entityQuery = trimRepeatedWhitespace(constraint.entityQuery)

  if (entityQuery) aliases.add(entityQuery)
  if (entityQuery.endsWith('党委')) aliases.add(entityQuery.slice(0, -2))
  if (entityQuery.endsWith('书记')) aliases.add(entityQuery.slice(0, -2))
  if (constraint.relationHint && entityQuery) {
    aliases.add(`${entityQuery}${constraint.relationHint}`)
  }

  return [...aliases].filter(Boolean)
}

export function hydrateGraphCandidate(rawNode) {
  const name = trimRepeatedWhitespace(rawNode.name)
  const kind = trimRepeatedWhitespace(rawNode.kind)
  const role = trimRepeatedWhitespace(rawNode.role)
  const detail = kind || role

  return {
    nodeId: rawNode.id,
    label: name,
    type: rawNode.type || 'Node',
    detail,
    kind,
    role,
    normalizedLabel: normalizeGraphText(name),
    normalizedKind: normalizeGraphText(kind),
    normalizedRole: normalizeGraphText(role),
    aliases: buildGraphAliases({
      name,
      kind,
      role,
      type: rawNode.type || 'Node',
    }),
  }
}

function computeCharacterOverlap(query, candidate) {
  const querySet = new Set(query.split('').filter(Boolean))
  const candidateSet = new Set(candidate.split('').filter(Boolean))
  if (querySet.size === 0 || candidateSet.size === 0) return 0

  let intersection = 0
  for (const char of querySet) {
    if (candidateSet.has(char)) intersection += 1
  }

  const union = new Set([...querySet, ...candidateSet]).size
  if (union === 0) return 0
  return Math.floor((intersection / union) * 12)
}

export function scoreGraphCandidate(constraint, candidate) {
  const normalizedQuery = normalizeGraphText(
    constraint.entityQuery || constraint.rawPrompt
  )
  if (!normalizedQuery) {
    return { score: 0, matchedBy: 'none' }
  }

  let score = 0
  let matchedBy = 'none'

  if (candidate.normalizedLabel === normalizedQuery) {
    score = 100
    matchedBy = 'exact_name'
  } else if (candidate.aliases.includes(normalizedQuery)) {
    score = 95
    matchedBy = 'exact_alias'
  } else if (
    candidate.normalizedLabel.startsWith(normalizedQuery) ||
    normalizedQuery.startsWith(candidate.normalizedLabel)
  ) {
    score = 88
    matchedBy = 'prefix_name'
  } else if (
    candidate.normalizedLabel.includes(normalizedQuery) ||
    normalizedQuery.includes(candidate.normalizedLabel)
  ) {
    score = 80
    matchedBy = 'contains_name'
  } else if (
    (candidate.normalizedKind &&
      (candidate.normalizedKind.includes(normalizedQuery) ||
        normalizedQuery.includes(candidate.normalizedKind))) ||
    (candidate.normalizedRole &&
      (candidate.normalizedRole.includes(normalizedQuery) ||
        normalizedQuery.includes(candidate.normalizedRole)))
  ) {
    score = 72
    matchedBy = 'detail_match'
  }

  score += computeCharacterOverlap(normalizedQuery, candidate.normalizedLabel)

  if (constraint.typeHint && constraint.typeHint === candidate.type) {
    score += 8
    matchedBy = matchedBy === 'none' ? 'type_hint' : matchedBy
  }

  return {
    score: Math.min(score, 100),
    matchedBy,
  }
}

export function resolveGraphTargetFromCandidates(constraint, candidates) {
  const scored = candidates
    .map((candidate) => ({
      ...candidate,
      ...scoreGraphCandidate(constraint, candidate),
    }))
    .sort((left, right) => right.score - left.score)

  const bestMatch = scored[0]
  if (!bestMatch || bestMatch.score < MATCH_THRESHOLD) {
    return null
  }

  return {
    nodeId: bestMatch.nodeId,
    label: bestMatch.label,
    type: bestMatch.type,
    detail: bestMatch.detail,
    score: bestMatch.score,
    matchedBy: bestMatch.matchedBy,
  }
}

function buildFulltextQueries(constraint) {
  const terms = new Set([
    trimRepeatedWhitespace(constraint.entityQuery),
    trimRepeatedWhitespace(constraint.rawPrompt),
    ...buildConstraintAliases(constraint),
  ])

  return [...terms]
    .filter(Boolean)
    .flatMap((term) => {
      const escaped = escapeFulltextTerm(term)
      return [`"${escaped}"`, escaped]
    })
}

function toGraphNode(node) {
  return {
    id: node.properties.id,
    label: node.properties.name,
    type: node.labels[0] || 'Node',
    detail: node.properties.kind || node.properties.role || '',
  }
}

function buildEdgeFact(edge, nodesById) {
  const source = nodesById.get(edge.source)
  const target = nodesById.get(edge.target)
  if (!source || !target) return null

  return {
    sourceId: edge.source,
    sourceLabel: source.label,
    targetId: edge.target,
    targetLabel: target.label,
    type: edge.type,
    text: `${source.label} -${edge.type}-> ${target.label}`,
  }
}

function scoreFactForCenter(fact, centerNode, relationHint) {
  let score = 0
  if (fact.sourceId === centerNode.id || fact.targetId === centerNode.id) score += 10
  if (relationHint && fact.text.includes(relationHint)) score += 4
  return score
}

export function buildEvidenceSubgraph({ centerNode, pathRecords, relationHint }) {
  const nodesById = new Map()
  const edgesByKey = new Map()

  nodesById.set(centerNode.id, centerNode)

  for (const path of pathRecords) {
    for (const segment of path.segments || []) {
      const sourceNode = toGraphNode(segment.start)
      const targetNode = toGraphNode(segment.end)
      nodesById.set(sourceNode.id, sourceNode)
      nodesById.set(targetNode.id, targetNode)

      const edgeKey = `${sourceNode.id}:${segment.relationship.type}:${targetNode.id}`
      if (!edgesByKey.has(edgeKey)) {
        edgesByKey.set(edgeKey, {
          id: edgeKey,
          source: sourceNode.id,
          target: targetNode.id,
          type: segment.relationship.type,
        })
      }
    }
  }

  const nodes = [...nodesById.values()]
  const edges = [...edgesByKey.values()]
  const facts = edges
    .map((edge) => buildEdgeFact(edge, nodesById))
    .filter(Boolean)
    .sort((left, right) => {
      return (
        scoreFactForCenter(right, centerNode, relationHint) -
        scoreFactForCenter(left, centerNode, relationHint)
      )
    })

  return {
    centerNode,
    nodes,
    edges,
    facts,
  }
}

function describeFactForCenter(fact, centerNode) {
  if (fact.type === 'GOVERNS' && fact.targetId === centerNode.id) {
    return `上级组织是${fact.sourceLabel}`
  }
  if (fact.type === 'HAS_BRANCH' && fact.sourceId === centerNode.id) {
    return `下设${fact.targetLabel}`
  }
  if (fact.type === 'LEADS' && fact.targetId === centerNode.id) {
    return `${fact.sourceLabel}负责该组织`
  }
  if (fact.type === 'COORDINATES' && fact.targetId === centerNode.id) {
    return `${fact.sourceLabel}协调相关工作`
  }
  if (fact.type === 'GUIDES' && fact.sourceId === centerNode.id) {
    return `指导${fact.targetLabel}`
  }
  if (fact.type === 'DRIVES' && fact.sourceId === centerNode.id) {
    return `推动${fact.targetLabel}`
  }
  if (fact.type === 'GENERATES' && fact.sourceId === centerNode.id) {
    return `关联${fact.targetLabel}`
  }
  if (fact.type === 'SUPPORTS' && fact.targetId === centerNode.id) {
    return `${fact.sourceLabel}为其提供支撑`
  }
  if (fact.type === 'SUPPORTS' && fact.sourceId === centerNode.id) {
    return `支撑${fact.targetLabel}`
  }
  if (fact.type === 'REFERENCES' && fact.sourceId === centerNode.id) {
    return `引用${fact.targetLabel}`
  }
  if (fact.type === 'READS' && fact.sourceId === centerNode.id) {
    return `读取${fact.targetLabel}`
  }

  const relationLabel = RELATION_TYPE_LABELS[fact.type] || fact.type
  if (fact.sourceId === centerNode.id) {
    return `${relationLabel}${fact.targetLabel}`
  }
  if (fact.targetId === centerNode.id) {
    return `与${fact.sourceLabel}存在${relationLabel}关系`
  }
  return `${fact.sourceLabel}与${fact.targetLabel}存在${relationLabel}关系`
}

export function buildEvidenceFallback(match, evidence) {
  const primaryFacts = evidence.facts
    .filter(
      (fact) =>
        fact.sourceId === evidence.centerNode.id ||
        fact.targetId === evidence.centerNode.id
    )
    .slice(0, 3)

  if (primaryFacts.length === 0) {
    return `已为您在图谱中定位"${match.label}"，但暂未找到足够的关联关系用于展开说明。`
  }

  const summary = primaryFacts
    .map((fact) => describeFactForCenter(fact, evidence.centerNode))
    .join('；')

  return `已为您在图谱中定位"${match.label}"。${summary}。`
}

export function buildGroundedAnswerPrompt({ constraint, match, evidence }) {
  const factLines = evidence.facts
    .slice(0, 6)
    .map((fact) => `- ${fact.text}`)
    .join('\n')

  return [
    `用户请求：${constraint.rawPrompt}`,
    `已命中的图谱目标：${match.label}（${match.type}${match.detail ? `，${match.detail}` : ''}）`,
    constraint.relationHint ? `用户关注关系：${constraint.relationHint}` : null,
    '请严格依据下面这些图谱事实，用简体中文在80字以内说明当前能看到什么，以及下一步可以看什么。',
    '不要编造事实，不要描述未提供的节点或关系。',
    '图谱事实：',
    factLines || '- 暂无可用事实',
  ]
    .filter(Boolean)
    .join('\n')
}

export function createGraphResolver({
  runQuery,
  ttlMs = DEFAULT_CACHE_TTL_MS,
  indexName = 'party_graph_nodes',
  fulltextLimit = DEFAULT_FULLTEXT_LIMIT,
}) {
  let cachedCandidates = null
  let cachedAt = 0
  let fulltextStatus = 'unknown'

  async function getGraphCandidates() {
    if (cachedCandidates && Date.now() - cachedAt < ttlMs) {
      return cachedCandidates
    }

    const result = await runQuery(`
      MATCH (n)
      WHERE n.id IS NOT NULL AND n.name IS NOT NULL
      RETURN
        n.id AS id,
        n.name AS name,
        labels(n)[0] AS type,
        coalesce(n.kind, '') AS kind,
        coalesce(n.role, '') AS role
    `)

    cachedCandidates = result.records.map((record) =>
      hydrateGraphCandidate({
        id: record.get('id'),
        name: record.get('name'),
        type: record.get('type'),
        kind: record.get('kind'),
        role: record.get('role'),
      })
    )
    cachedAt = Date.now()
    return cachedCandidates
  }

  async function resolveGraphTarget(constraint) {
    let candidates = []

    if (fulltextStatus !== 'unavailable') {
      try {
        const results = []
        const seen = new Set()
        for (const query of buildFulltextQueries(constraint)) {
          const response = await runQuery(
            `
              CALL db.index.fulltext.queryNodes($indexName, $query)
              YIELD node, score
              RETURN node, score
              LIMIT $limit
            `,
            {
              indexName,
              query,
              limit: fulltextLimit,
            }
          )

          for (const record of response.records) {
            const node = record.get('node')
            const nodeId = node?.properties?.id
            if (!nodeId || seen.has(nodeId)) continue
            seen.add(nodeId)
            results.push(
              hydrateGraphCandidate({
                id: nodeId,
                name: node.properties.name,
                type: node.labels[0] || 'Node',
                kind: node.properties.kind || '',
                role: node.properties.role || '',
              })
            )
          }
        }
        candidates = results
        fulltextStatus = 'available'
      } catch {
        fulltextStatus = 'unavailable'
      }
    }

    if (candidates.length === 0) {
      candidates = await getGraphCandidates()
    } else {
      const fallbackCandidates = await getGraphCandidates()
      const existingIds = new Set(candidates.map((candidate) => candidate.nodeId))
      for (const candidate of fallbackCandidates) {
        if (existingIds.has(candidate.nodeId)) continue
        candidates.push(candidate)
      }
    }

    return resolveGraphTargetFromCandidates(constraint, candidates)
  }

  async function findEvidenceSubgraph(match, constraint) {
    const depth = match.type === 'Org' || match.type === 'Branch' ? 2 : 1

    const centerResult = await runQuery(
      `
        MATCH (center {id: $nodeId})
        RETURN center
      `,
      { nodeId: match.nodeId }
    )
    const center = centerResult.records[0]?.get('center')
    if (!center) {
      return {
        centerNode: null,
        nodes: [],
        edges: [],
        facts: [],
      }
    }

    const pathResult = await runQuery(
      `
        MATCH p=(center {id: $nodeId})-[*1..${depth}]-(neighbor)
        RETURN p
      `,
      { nodeId: match.nodeId }
    )

    return buildEvidenceSubgraph({
      centerNode: toGraphNode(center),
      pathRecords: pathResult.records.map((record) => record.get('p')),
      relationHint: constraint.relationHint,
    })
  }

  return {
    extractGraphConstraint,
    resolveGraphTarget,
    findEvidenceSubgraph,
    buildGroundedAnswerPrompt,
    buildEvidenceFallback,
  }
}

export { MATCH_THRESHOLD }
