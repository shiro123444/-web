import { useLocation } from '@tanstack/react-router'
import { PartyAssistantMark } from '@/components/icons/party-assistant-mark'
import { useAgentRuntimeStore } from '@/stores/agent-runtime-store'
import { cn } from '@/lib/utils'

const SHORTCUT_LABEL =
  typeof navigator !== 'undefined' &&
  navigator.platform.toLowerCase().includes('mac')
    ? '⌘J'
    : 'Ctrl+J'

export function AgentHeaderLauncher() {
  const pathname = useLocation({ select: (location) => location.pathname })
  const open = useAgentRuntimeStore((s) => s.open)
  const setOpen = useAgentRuntimeStore((s) => s.setOpen)
  const activeRunId = useAgentRuntimeStore((s) => s.activeRunId)
  const runs = useAgentRuntimeStore((s) => s.runs)

  if (pathname === '/assistant') return null

  const activeRun = activeRunId ? runs[activeRunId] : null
  const isBusy =
    activeRun?.status === 'running' || activeRun?.status === 'queued'

  return (
    <button
      type='button'
      aria-label='打开智能助手'
      onClick={() => setOpen(!open)}
      className={cn(
        'group inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 bg-background/80 px-2.5 text-sm text-muted-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
        open && 'border-primary/40 text-foreground'
      )}
    >
      <span className='relative text-primary'>
        <PartyAssistantMark className='size-4' />
        {isBusy && (
          <span className='absolute -top-0.5 -right-0.5 flex size-2'>
            <span className='absolute inline-flex size-full animate-ping rounded-full bg-primary/50' />
            <span className='relative inline-flex size-2 rounded-full bg-primary' />
          </span>
        )}
      </span>
      <span className='hidden font-medium lg:inline'>助手</span>
      <span className='hidden text-[11px] tracking-wide text-muted-foreground transition-colors group-hover:text-foreground xl:inline'>
        {SHORTCUT_LABEL}
      </span>
    </button>
  )
}
