export const EVENT_TYPES = Object.freeze({
  TASK_RECEIPT: 'task_receipt',
  TOOL_CALL: 'tool_call',
  FRONTEND_ACTION: 'frontend_action',
  TEXT: 'text',
  DONE: 'done',
  ERROR: 'error',
})

export function sendEvent(res, event) {
  res.write(`data: ${JSON.stringify(event)}\n\n`)
}

export function taskReceipt({
  runId,
  taskType = 'party_consult',
  label,
  message,
  steps,
  metadata,
}) {
  const event = {
    type: EVENT_TYPES.TASK_RECEIPT,
    run_id: runId,
    task_type: taskType,
    label,
    status: 'running',
    message,
    steps,
  }
  if (metadata) event.metadata = metadata
  return event
}

export function toolCall(tool, status = 'completed') {
  return { type: EVENT_TYPES.TOOL_CALL, tool, status }
}

export function textChunk(content) {
  return { type: EVENT_TYPES.TEXT, content }
}

export function done({ sessionId, toolCallCount = 0, stopReason = 'completed' }) {
  return {
    type: EVENT_TYPES.DONE,
    session_id: sessionId,
    tool_call_count: toolCallCount,
    stop_reason: stopReason,
  }
}

export function errorEvent(message) {
  return { type: EVENT_TYPES.ERROR, message: String(message) }
}
