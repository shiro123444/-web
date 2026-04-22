import fs from 'fs'
import path from 'path'
import { EventEmitter } from 'events'
import { fileURLToPath } from 'url'

const baseDir = fileURLToPath(new URL('../.runtime', import.meta.url))
const storagePath = path.join(baseDir, 'agent-runs.json')

function ensureStorage() {
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true })
  }
  if (!fs.existsSync(storagePath)) {
    fs.writeFileSync(storagePath, JSON.stringify({ runs: [] }, null, 2))
  }
}

function safeRead() {
  ensureStorage()
  try {
    return JSON.parse(fs.readFileSync(storagePath, 'utf8'))
  } catch {
    return { runs: [] }
  }
}

function safeWrite(payload) {
  ensureStorage()
  fs.writeFileSync(storagePath, JSON.stringify(payload, null, 2))
}

function summarizeText(events) {
  return events
    .filter((event) => event.type === 'text' && typeof event.content === 'string')
    .map((event) => event.content)
    .join('')
    .slice(0, 200)
}

export class RunStore {
  constructor() {
    this.emitter = new EventEmitter()
  }

  createRun({ runId, prompt, source = 'global_launcher' }) {
    const now = Date.now()
    const data = safeRead()
    data.runs.unshift({
      run_id: runId,
      prompt,
      source,
      status: 'queued',
      created_at: now,
      updated_at: now,
      last_text_preview: '',
      events: [],
    })
    safeWrite(data)
  }

  appendEvent(runId, event) {
    const data = safeRead()
    const run = data.runs.find((item) => item.run_id === runId)
    if (!run) return

    run.events.push(event)
    run.updated_at = Date.now()

    if (event.type === 'task_receipt') run.status = 'running'
    if (event.type === 'done') run.status = 'completed'
    if (event.type === 'error') run.status = 'failed'

    run.last_text_preview = summarizeText(run.events)
    safeWrite(data)
    this.emitter.emit(`run:${runId}`, event)
  }

  getRun(runId) {
    const data = safeRead()
    return data.runs.find((item) => item.run_id === runId) || null
  }

  listRuns(limit = 20) {
    const data = safeRead()
    return data.runs.slice(0, limit).map((run) => ({
      run_id: run.run_id,
      prompt: run.prompt,
      source: run.source,
      status: run.status,
      created_at: run.created_at,
      updated_at: run.updated_at,
      last_text_preview: run.last_text_preview,
    }))
  }

  subscribe(runId, handler) {
    const eventName = `run:${runId}`
    this.emitter.on(eventName, handler)
    return () => this.emitter.off(eventName, handler)
  }
}

export const runStore = new RunStore()
