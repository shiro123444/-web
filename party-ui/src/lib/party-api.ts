import { dispatch as dispatchFrontendAction, type FrontendAction } from '@/lib/agent-dispatcher'

export type PartyOverview = {
  cards: Array<{ label: string; value: number; hint: string }>
  timeline: Array<{ title: string; time: string }>
}

export type PartyMaterial = {
  id: string
  title: string
  type: string
  status: string
  updatedAt: string
  tags: string[]
}

export type PartyGraphNode = {
  id: string
  label: string
  type: string
  detail?: string
}

export type PartyGraphLink = {
  id: string
  source: string
  target: string
  type: string
}

export type PartyGraph = {
  nodes: PartyGraphNode[]
  links: PartyGraphLink[]
}

export type PartyDocument = {
  id: string
  title: string
  description: string
  file_type: string
  file_size: number
  source: string
  status: string
  is_indexed: boolean
  chunks_count: number
  extraction_method?: string
  uploaded_by?: string
  created_at: string
  updated_at: string
  error_message?: string
}

export type PartyDocumentQueryResult = {
  document_id: string
  document_title: string
  content: string
  location?: string | null
  heading?: string | null
  file_type: string
  score: number
}

const API_BASE =
  import.meta.env.VITE_PARTY_API_BASE_URL || '/api'

export async function fetchOverview(): Promise<PartyOverview> {
  const res = await fetch(`${API_BASE}/party/overview`)
  if (!res.ok) throw new Error('failed to fetch overview')
  return res.json()
}

export async function fetchMaterials(): Promise<PartyMaterial[]> {
  const res = await fetch(`${API_BASE}/party/materials`)
  if (!res.ok) throw new Error('failed to fetch materials')
  return res.json()
}

export async function fetchGraph(): Promise<PartyGraph> {
  const res = await fetch(`${API_BASE}/party/graph`)
  if (!res.ok) throw new Error('failed to fetch graph')
  return res.json()
}

export async function fetchDocuments(): Promise<PartyDocument[]> {
  const res = await fetch(`${API_BASE}/documents`)
  if (!res.ok) throw new Error('failed to fetch documents')
  return res.json()
}

export async function uploadDocument(
  file: File,
  meta?: { title?: string; description?: string }
) {
  const formData = new FormData()
  formData.append('file', file)
  if (meta?.title) formData.append('title', meta.title)
  if (meta?.description) formData.append('description', meta.description)

  const res = await fetch(`${API_BASE}/documents/upload`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'failed to upload document' }))
    throw new Error(String(body.error || 'failed to upload document'))
  }
  return res.json() as Promise<PartyDocument>
}

export async function queryDocuments(payload: {
  query: string
  limit?: number
}) {
  const res = await fetch(`${API_BASE}/documents/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'failed to query documents' }))
    throw new Error(String(body.error || 'failed to query documents'))
  }
  return res.json() as Promise<PartyDocumentQueryResult[]>
}

export async function deleteDocument(id: string) {
  const res = await fetch(`${API_BASE}/documents/${id}`, {
    method: 'DELETE',
  })
  if (!res.ok) throw new Error('failed to delete document')
  return res.json() as Promise<{ ok: boolean; id: string }>
}

export function getDocumentDownloadUrl(id: string) {
  return `${API_BASE}/documents/${id}/download`
}

export async function streamAssistant(
  prompt: string,
  handlers: {
    onText: (chunk: string) => void
    onTool?: (tool: string, status: string) => void
    onReceipt?: (message: string) => void
    onFrontendAction?: (event: FrontendAction) => void
    onDone?: () => void
  }
) {
  const response = await fetch(`${API_BASE}/agent/public/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent_name: 'party-assistant', prompt, context: {} }),
  })

  if (!response.ok || !response.body) {
    throw new Error('assistant stream unavailable')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() || ''

    for (const event of events) {
      const line = event
        .split('\n')
        .find((entry) => entry.startsWith('data: '))
      if (!line) continue
      const payload = JSON.parse(line.slice(6)) as Record<string, unknown>
      if (payload.type === 'text' && typeof payload.content === 'string') {
        handlers.onText(payload.content)
      } else if (payload.type === 'tool_call') {
        handlers.onTool?.(
          typeof payload.tool === 'string' ? payload.tool : 'unknown',
          typeof payload.status === 'string' ? payload.status : 'completed'
        )
      } else if (payload.type === 'task_receipt') {
        handlers.onReceipt?.(
          typeof payload.message === 'string'
            ? payload.message
            : '正在准备助手响应'
        )
      } else if (payload.type === 'frontend_action') {
        const action = payload as unknown as FrontendAction
        dispatchFrontendAction(action)
        handlers.onFrontendAction?.(action)
      } else if (payload.type === 'done') {
        handlers.onDone?.()
      }
    }
  }
}
