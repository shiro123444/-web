import { dispatch as dispatchFrontendAction, type FrontendAction } from '@/lib/agent-dispatcher'
import type { AgentRunEvent } from '@/stores/agent-runtime-store'

const API_BASE = import.meta.env.VITE_PARTY_API_BASE_URL || '/api'

export async function createAgentRun(prompt: string, source = 'global_launcher') {
  const response = await fetch(`${API_BASE}/agent/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, source }),
  })

  if (!response.ok) {
    throw new Error('failed to create agent run')
  }

  return response.json() as Promise<{ run_id: string; status: string }>
}

export async function fetchAgentRuns(limit = 20) {
  const response = await fetch(`${API_BASE}/agent/runs?limit=${limit}`)
  if (!response.ok) {
    throw new Error('failed to fetch agent runs')
  }
  return response.json() as Promise<{
    runs: Array<{
      run_id: string
      prompt: string
      status: string
      source: string
      updated_at: number
      created_at: number
      last_text_preview?: string
    }>
  }>
}

export async function fetchAgentRun(runId: string) {
  const response = await fetch(`${API_BASE}/agent/runs/${runId}`)
  if (!response.ok) {
    throw new Error('failed to fetch agent run')
  }
  return response.json() as Promise<{
    run_id: string
    prompt: string
    source: string
    status: 'queued' | 'running' | 'completed' | 'failed'
    updated_at: number
    events: AgentRunEvent[]
  }>
}

export async function streamAgentRun(
  runId: string,
  handlers: {
    onEvent: (event: AgentRunEvent) => void
    onDone?: () => void
  }
) {
  const response = await fetch(`${API_BASE}/agent/runs/${runId}/stream`)
  if (!response.ok || !response.body) {
    throw new Error('run stream unavailable')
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
      if (payload.type === 'frontend_action') {
        dispatchFrontendAction(payload as unknown as FrontendAction)
      }
      handlers.onEvent(payload as AgentRunEvent)
      if (payload.type === 'done') {
        handlers.onDone?.()
      }
    }
  }
}
