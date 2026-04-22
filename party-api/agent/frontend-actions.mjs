import { EVENT_TYPES } from './protocol.mjs'

function action(name, payload) {
  return { type: EVENT_TYPES.FRONTEND_ACTION, action: name, payload }
}

export function navigatePage(path) {
  return action('navigate_page', { path })
}

export function showToast(message, level = 'info') {
  return action('show_toast', { message, level })
}

export function emitGraphBatch({ batchId, steps, mode = 'best_effort' }) {
  return action('emit_graph_batch', { batch_id: batchId, mode, steps })
}

export function setFilter({ scope, filter }) {
  return action('set_filter', { scope, filter })
}
