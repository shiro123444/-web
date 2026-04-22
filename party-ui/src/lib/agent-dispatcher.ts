import { toast } from 'sonner'
import { useDocumentQuery } from '@/stores/document-query-store'
import { useMaterialsFilter } from '@/stores/materials-filter-store'

type ToastLevel = 'info' | 'success' | 'warning' | 'error'

export type FrontendAction =
  | {
      type: 'frontend_action'
      action: 'navigate_page'
      payload: { path: string }
    }
  | {
      type: 'frontend_action'
      action: 'show_toast'
      payload: { message: string; level?: ToastLevel }
    }
  | {
      type: 'frontend_action'
      action: 'emit_graph_batch'
      payload: {
        batch_id: string
        mode?: 'best_effort' | 'strict'
        steps: Array<GraphBatchStep>
      }
    }
  | {
      type: 'frontend_action'
      action: 'set_filter'
      payload: {
        scope: 'materials'
        filter: { keyword?: string; matchField?: 'all' | 'tags' }
      }
    }
  | {
      type: 'frontend_action'
      action: 'set_filter'
      payload: {
        scope: 'documents'
        filter: { query?: string }
      }
    }

export type GraphBatchStep =
  | { command: 'focus_node'; target: string }
  | { command: 'open_panel'; target: string }
  | { command: 'fit_view' }

type RouterLike = {
  history: {
    push: (path: string) => void
    location: { pathname: string }
  }
}

type PendingEntry = {
  action: FrontendAction
  expiresAt: number
  batchId?: string
}

const PENDING_TTL_MS = 10_000

let router: RouterLike | null = null
const pendingByRoute = new Map<string, PendingEntry>()
const subscribersByRoute = new Map<string, Set<() => void>>()

export function configureDispatcher(config: { router: RouterLike }) {
  router = config.router
}

export function dispatch(event: FrontendAction) {
  switch (event.action) {
    case 'navigate_page':
      handleNavigate(event.payload.path)
      return
    case 'show_toast':
      handleToast(event.payload.message, event.payload.level ?? 'info')
      return
    case 'emit_graph_batch':
      queuePending('/graph', event, event.payload.batch_id)
      return
    case 'set_filter':
      handleSetFilter(event.payload)
      return
  }
}

export function subscribeRoute(route: string, handler: () => void): () => void {
  let set = subscribersByRoute.get(route)
  if (!set) {
    set = new Set()
    subscribersByRoute.set(route, set)
  }
  set.add(handler)
  return () => {
    const current = subscribersByRoute.get(route)
    if (!current) return
    current.delete(handler)
    if (current.size === 0) subscribersByRoute.delete(route)
  }
}

function notifySubscribers(route: string) {
  const set = subscribersByRoute.get(route)
  if (!set || set.size === 0) return
  for (const handler of set) {
    try {
      handler()
    } catch {
      // One bad subscriber must not break the others.
    }
  }
}

function handleNavigate(path: string) {
  if (!router) return
  if (router.history.location.pathname === path) return
  router.history.push(path)
}

function handleToast(message: string, level: ToastLevel) {
  switch (level) {
    case 'success':
      toast.success(message)
      return
    case 'warning':
      toast.warning(message)
      return
    case 'error':
      toast.error(message)
      return
    case 'info':
    default:
      toast(message)
      return
  }
}

function handleSetFilter(payload: {
  scope: 'materials' | 'documents'
  filter: { keyword?: string; matchField?: 'all' | 'tags'; query?: string }
}) {
  // Pure-state action: write directly to the target store so the consuming
  // page reacts without requiring a pending queue. Extend per new scope.
  if (payload.scope === 'materials') {
    useMaterialsFilter.getState().applyFilter(payload.filter)
    return
  }
  if (payload.scope === 'documents') {
    useDocumentQuery.getState().applyQuery(payload.filter.query || '')
  }
}

function queuePending(route: string, action: FrontendAction, batchId?: string) {
  pendingByRoute.set(route, {
    action,
    batchId,
    expiresAt: Date.now() + PENDING_TTL_MS,
  })
  notifySubscribers(route)
}

export function consumePendingActions(
  route: string,
  actionType: FrontendAction['action']
): FrontendAction | null {
  const entry = pendingByRoute.get(route)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    pendingByRoute.delete(route)
    return null
  }
  if (entry.action.action !== actionType) return null
  pendingByRoute.delete(route)
  return entry.action
}

export function __resetForTests() {
  router = null
  pendingByRoute.clear()
  subscribersByRoute.clear()
}
