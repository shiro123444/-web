import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildEvidenceSubgraph,
  createGraphResolver,
  extractGraphConstraint,
  hydrateGraphCandidate,
  resolveGraphTargetFromCandidates,
} from './graph-resolver.mjs'

function makeNode({ id, name, type, kind = '', role = '' }) {
  return {
    properties: { id, name, kind, role },
    labels: [type],
  }
}

function makePath(segments) {
  return { segments }
}

test('extractGraphConstraint trims prompt noise', () => {
  assert.equal(
    extractGraphConstraint('带我看看人工智能学院党委').entityQuery,
    '人工智能学院党委'
  )
  assert.equal(
    extractGraphConstraint('帮我在图谱里看张明书记').entityQuery,
    '张明书记'
  )
  assert.equal(
    extractGraphConstraint('看看组织生活覆盖率').entityQuery,
    '组织生活覆盖率'
  )
})

test('resolveGraphTargetFromCandidates picks best matching graph node', () => {
  const candidates = [
    hydrateGraphCandidate({
      id: 'org-ai',
      name: '人工智能学院党委',
      type: 'Org',
      kind: '二级院系党委',
      role: '',
    }),
    hydrateGraphCandidate({
      id: 'person-zhang',
      name: '张明',
      type: 'Person',
      kind: '',
      role: '党委书记',
    }),
    hydrateGraphCandidate({
      id: 'indicator-coverage',
      name: '组织生活覆盖率',
      type: 'Indicator',
      kind: '',
      role: '',
    }),
  ]

  assert.equal(
    resolveGraphTargetFromCandidates(
      extractGraphConstraint('人工智能学院'),
      candidates
    )?.nodeId,
    'org-ai'
  )
  assert.equal(
    resolveGraphTargetFromCandidates(
      extractGraphConstraint('张明书记'),
      candidates
    )?.nodeId,
    'person-zhang'
  )
  assert.equal(
    resolveGraphTargetFromCandidates(
      extractGraphConstraint('组织生活覆盖率'),
      candidates
    )?.nodeId,
    'indicator-coverage'
  )
  assert.equal(
    resolveGraphTargetFromCandidates(
      extractGraphConstraint('完全不存在的对象'),
      candidates
    ),
    null
  )
})

test('buildEvidenceSubgraph returns center-linked facts', () => {
  const centerNode = {
    id: 'org-ai',
    label: '人工智能学院党委',
    type: 'Org',
    detail: '二级院系党委',
  }

  const evidence = buildEvidenceSubgraph({
    centerNode,
    relationHint: null,
    pathRecords: [
      makePath([
        {
          start: makeNode({
            id: 'org-school',
            name: '武汉某高校党委',
            type: 'Org',
            kind: '学校党委',
          }),
          relationship: { type: 'GOVERNS' },
          end: makeNode({
            id: 'org-ai',
            name: '人工智能学院党委',
            type: 'Org',
            kind: '二级院系党委',
          }),
        },
      ]),
      makePath([
        {
          start: makeNode({
            id: 'org-ai',
            name: '人工智能学院党委',
            type: 'Org',
            kind: '二级院系党委',
          }),
          relationship: { type: 'HAS_BRANCH' },
          end: makeNode({
            id: 'branch-teacher-1',
            name: '教师第一党支部',
            type: 'Branch',
          }),
        },
      ]),
      makePath([
        {
          start: makeNode({
            id: 'person-zhang',
            name: '张明',
            type: 'Person',
            role: '党委书记',
          }),
          relationship: { type: 'LEADS' },
          end: makeNode({
            id: 'org-ai',
            name: '人工智能学院党委',
            type: 'Org',
            kind: '二级院系党委',
          }),
        },
      ]),
    ],
  })

  assert.ok(
    evidence.facts.some((fact) =>
      fact.text.includes('武汉某高校党委 -GOVERNS-> 人工智能学院党委')
    )
  )
  assert.ok(
    evidence.facts.some((fact) =>
      fact.text.includes('人工智能学院党委 -HAS_BRANCH-> 教师第一党支部')
    )
  )
  assert.ok(
    evidence.facts.some((fact) =>
      fact.text.includes('张明 -LEADS-> 人工智能学院党委')
    )
  )
})

test('createGraphResolver prefers fulltext candidates and reranks them', async () => {
  const resolver = createGraphResolver({
    ttlMs: 30_000,
    runQuery: async (query, params) => {
      if (query.includes('CALL db.index.fulltext.queryNodes')) {
        return {
          records: [
            {
              get(key) {
                if (key === 'node') {
                  return makeNode({
                    id: 'org-ai',
                    name: '人工智能学院党委',
                    type: 'Org',
                    kind: '二级院系党委',
                  })
                }
                if (key === 'score') return 8.5
                return undefined
              },
            },
          ],
        }
      }

      if (query.includes('RETURN\n        n.id AS id')) {
        return {
          records: [
            {
              get(key) {
                return {
                  id: 'org-ai',
                  name: '人工智能学院党委',
                  type: 'Org',
                  kind: '二级院系党委',
                  role: '',
                }[key]
              },
            },
          ],
        }
      }

      return { records: [] }
    },
  })

  const match = await resolver.resolveGraphTarget(
    extractGraphConstraint('带我看看人工智能学院党委')
  )

  assert.equal(match?.nodeId, 'org-ai')
  assert.equal(match?.matchedBy, 'exact_name')
})
