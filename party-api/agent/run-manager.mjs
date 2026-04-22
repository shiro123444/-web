import { runStore } from './run-store.mjs'
import { errorEvent } from './protocol.mjs'

export class RunManager {
  constructor({ runAgentTurn, buildAnswer, graphResolver, queryDocuments }) {
    this.runAgentTurn = runAgentTurn
    this.buildAnswer = buildAnswer
    this.graphResolver = graphResolver
    this.queryDocuments = queryDocuments
    this.activeRuns = new Map()
  }

  startRun({ prompt, source = 'global_launcher' }) {
    const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    runStore.createRun({ runId, prompt, source })

    const task = this.runAgentTurn({
      runId,
      prompt,
      sendEvent: (event) => runStore.appendEvent(runId, event),
      buildAnswer: this.buildAnswer,
      graphResolver: this.graphResolver,
      queryDocuments: this.queryDocuments,
    })
      .catch((error) => {
        runStore.appendEvent(runId, errorEvent(String(error)))
      })
      .finally(() => {
        this.activeRuns.delete(runId)
      })

    this.activeRuns.set(runId, task)
    return { runId }
  }
}
