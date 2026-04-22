import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FrontendAction } from '@/lib/agent-dispatcher'

export type AgentRunEvent =
  | {
      type: 'task_receipt'
      message?: string
      run_id?: string
      steps?: Array<{ id: string; label: string; status: string }>
    }
  | { type: 'tool_call'; tool: string; status: string }
  | FrontendAction
  | { type: 'text'; content: string }
  | { type: 'done'; session_id?: string; stop_reason?: string }
  | { type: 'error'; message: string }

type AgentMessage = {
  role: 'assistant' | 'user'
  content: string
}

type AgentRunRecord = {
  runId: string
  prompt: string
  source: string
  status: 'queued' | 'running' | 'completed' | 'failed'
  messages: AgentMessage[]
  tools: string[]
  lastReceipt?: string
  updatedAt: number
}

type AgentRuntimeState = {
  open: boolean
  activeRunId: string | null
  runs: Record<string, AgentRunRecord>
  orderedRunIds: string[]
  setOpen: (open: boolean) => void
  setActiveRun: (runId: string | null) => void
  createRun: (runId: string, prompt: string, source: string) => void
  appendUserMessage: (runId: string, content: string) => void
  applyEvent: (runId: string, event: AgentRunEvent) => void
  mergeRunSummaries: (runs: Array<{
    run_id: string
    prompt: string
    source: string
    status: 'queued' | 'running' | 'completed' | 'failed'
    updated_at: number
  }>) => void
  hydrateRun: (run: {
    run_id: string
    prompt: string
    source: string
    status: 'queued' | 'running' | 'completed' | 'failed'
    updated_at: number
    events: AgentRunEvent[]
  }) => void
}

function ensureRun(state: AgentRuntimeState, runId: string): AgentRunRecord {
  return (
    state.runs[runId] || {
      runId,
      prompt: '',
      source: 'global_launcher',
      status: 'queued',
      messages: [],
      tools: [],
      updatedAt: Date.now(),
    }
  )
}

export const useAgentRuntimeStore = create<AgentRuntimeState>()(
  persist(
    (set) => ({
      open: false,
      activeRunId: null,
      runs: {},
      orderedRunIds: [],
      setOpen: (open) => set({ open }),
      setActiveRun: (runId) => set({ activeRunId: runId }),
      createRun: (runId, prompt, source) =>
        set((state) => ({
          activeRunId: runId,
          runs: {
            ...state.runs,
            [runId]: {
              runId,
              prompt,
              source,
              status: 'queued',
              messages: [],
              tools: [],
              updatedAt: Date.now(),
            },
          },
          orderedRunIds: [runId, ...state.orderedRunIds.filter((id) => id !== runId)],
        })),
      appendUserMessage: (runId, content) =>
        set((state) => {
          const run = ensureRun(state as AgentRuntimeState, runId)
          return {
            runs: {
              ...state.runs,
              [runId]: {
                ...run,
                messages: [...run.messages, { role: 'user', content }],
                updatedAt: Date.now(),
              },
            },
          }
        }),
      applyEvent: (runId, event) =>
        set((state) => {
          const run = ensureRun(state as AgentRuntimeState, runId)
          const next = { ...run, updatedAt: Date.now() }

          if (event.type === 'task_receipt') {
            next.status = 'running'
            next.lastReceipt = event.message || ''
            if (
              next.messages.length === 0 ||
              next.messages[next.messages.length - 1]?.role !== 'assistant'
            ) {
              next.messages = [...next.messages, { role: 'assistant', content: '' }]
            }
          } else if (event.type === 'tool_call') {
            next.tools = [...next.tools, `${event.tool} · ${event.status}`]
          } else if (event.type === 'text') {
            const messages = [...next.messages]
            const last = messages[messages.length - 1]
            if (last?.role === 'assistant') {
              messages[messages.length - 1] = {
                ...last,
                content: `${last.content}${event.content}`,
              }
            } else {
              messages.push({ role: 'assistant', content: event.content })
            }
            next.messages = messages
          } else if (event.type === 'done') {
            next.status = 'completed'
          } else if (event.type === 'error') {
            next.status = 'failed'
            next.messages = [
              ...next.messages,
              { role: 'assistant', content: `助手暂时不可用：${event.message}` },
            ]
          }

          return {
            runs: { ...state.runs, [runId]: next },
          }
        }),
      mergeRunSummaries: (incomingRuns) =>
        set((state) => {
          const nextRuns = { ...state.runs }
          const incomingIds = incomingRuns.map((run) => run.run_id)

          for (const run of incomingRuns) {
            const existing = nextRuns[run.run_id]
            nextRuns[run.run_id] = {
              runId: run.run_id,
              prompt: run.prompt,
              source: run.source,
              status: run.status,
              messages:
                existing?.messages ??
                (run.prompt ? [{ role: 'user', content: run.prompt }] : []),
              tools: existing?.tools ?? [],
              lastReceipt: existing?.lastReceipt,
              updatedAt: run.updated_at,
            }
          }

          return {
            runs: nextRuns,
            orderedRunIds: [
              ...incomingIds,
              ...state.orderedRunIds.filter((id) => !incomingIds.includes(id)),
            ],
          }
        }),
      hydrateRun: (run) =>
        set((state) => {
          const messages: AgentMessage[] = []
          const tools: string[] = []
          let status = run.status
          let lastReceipt = ''

          for (const event of run.events || []) {
            if (event.type === 'task_receipt') {
              status = 'running'
              lastReceipt = event.message || ''
              if (
                messages.length === 0 ||
                messages[messages.length - 1]?.role !== 'assistant'
              ) {
                messages.push({ role: 'assistant', content: '' })
              }
            } else if (event.type === 'tool_call') {
              tools.push(`${event.tool} · ${event.status}`)
            } else if (event.type === 'text') {
              const last = messages[messages.length - 1]
              if (last?.role === 'assistant') {
                messages[messages.length - 1] = {
                  ...last,
                  content: `${last.content}${event.content}`,
                }
              } else {
                messages.push({ role: 'assistant', content: event.content })
              }
            } else if (event.type === 'done') {
              status = 'completed'
            } else if (event.type === 'error') {
              status = 'failed'
              messages.push({
                role: 'assistant',
                content: `助手暂时不可用：${event.message}`,
              })
            }
          }

          const existing = state.runs[run.run_id]
          const userMessage =
            existing?.messages?.find((message) => message.role === 'user') ||
            (run.prompt
              ? ({ role: 'user', content: run.prompt } as AgentMessage)
              : null)

          return {
            runs: {
              ...state.runs,
              [run.run_id]: {
                runId: run.run_id,
                prompt: run.prompt,
                source: run.source,
                status,
                messages: userMessage ? [userMessage, ...messages] : messages,
                tools,
                lastReceipt,
                updatedAt: run.updated_at,
              },
            },
            orderedRunIds: [
              run.run_id,
              ...state.orderedRunIds.filter((id) => id !== run.run_id),
            ],
          }
        }),
    }),
    {
      name: 'party-agent-runtime',
      partialize: (state) => ({
        activeRunId: state.activeRunId,
        runs: state.runs,
        orderedRunIds: state.orderedRunIds,
      }),
    }
  )
)
