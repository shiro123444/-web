import { useEffect, useRef } from 'react'
import {
  fetchAgentRun,
  fetchAgentRuns,
  streamAgentRun,
} from '@/lib/agent-runtime-api'
import { useAgentRuntimeStore } from '@/stores/agent-runtime-store'

export function AgentRuntimeController() {
  const activeRunId = useAgentRuntimeStore((s) => s.activeRunId)
  const setActiveRun = useAgentRuntimeStore((s) => s.setActiveRun)
  const applyEvent = useAgentRuntimeStore((s) => s.applyEvent)
  const hydrateRun = useAgentRuntimeStore((s) => s.hydrateRun)
  const mergeRunSummaries = useAgentRuntimeStore((s) => s.mergeRunSummaries)
  const runs = useAgentRuntimeStore((s) => s.runs)
  const streamingRunIdRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    fetchAgentRuns()
      .then(({ runs: remoteRuns }) => {
        if (cancelled) return
        mergeRunSummaries(
          remoteRuns.map((run) => ({
            run_id: run.run_id,
            prompt: run.prompt,
            source: run.source,
            status: run.status as 'queued' | 'running' | 'completed' | 'failed',
            updated_at: run.updated_at,
          }))
        )

        if (!activeRunId && remoteRuns.length > 0) {
          setActiveRun(remoteRuns[0]?.run_id ?? null)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [activeRunId, mergeRunSummaries, setActiveRun])

  useEffect(() => {
    if (!activeRunId) return

    let cancelled = false

    fetchAgentRun(activeRunId)
      .then((snapshot) => {
        if (!cancelled) {
          hydrateRun(snapshot)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [activeRunId, hydrateRun])

  useEffect(() => {
    const runId = activeRunId
    if (!runId) return
    const run = runs[runId]
    if (!run || (run.status !== 'queued' && run.status !== 'running')) return
    if (streamingRunIdRef.current === runId) return

    let cancelled = false
    streamingRunIdRef.current = runId

    streamAgentRun(runId, {
      onEvent: (event) => {
        if (cancelled) return
        applyEvent(runId, event)
      },
      onDone: () => {
        if (cancelled) return
        if (streamingRunIdRef.current === runId) {
          streamingRunIdRef.current = null
        }
      },
    }).catch(() => {
      if (!cancelled) {
        applyEvent(runId, {
          type: 'error',
          message: 'run stream unavailable',
        })
      }
      if (streamingRunIdRef.current === runId) {
        streamingRunIdRef.current = null
      }
    })

    return () => {
      cancelled = true
    }
  }, [activeRunId, applyEvent, runs])

  useEffect(() => {
    const runId = activeRunId
    if (!runId) return
    const run = runs[runId]
    if (!run || (run.status !== 'queued' && run.status !== 'running')) return

    let cancelled = false
    const tick = async () => {
      try {
        const snapshot = await fetchAgentRun(runId)
        if (!cancelled) {
          hydrateRun(snapshot)
        }
      } catch {
        // Polling is a resilience fallback; ignore transient failures.
      }
    }

    void tick()
    const timer = window.setInterval(tick, 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [activeRunId, hydrateRun, runs])

  return null
}
