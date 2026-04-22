import { useEffect } from 'react'
import { useLocation } from '@tanstack/react-router'
import { AgentRuntimeWorkspace } from '@/components/agent/agent-runtime-workspace'
import { PartyAssistantMark } from '@/components/icons/party-assistant-mark'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAgentRuntimeStore } from '@/stores/agent-runtime-store'

export function GlobalAgentSheet() {
  const pathname = useLocation({ select: (location) => location.pathname })
  const open = useAgentRuntimeStore((s) => s.open)
  const setOpen = useAgentRuntimeStore((s) => s.setOpen)
  const activeRunId = useAgentRuntimeStore((s) => s.activeRunId)
  const runs = useAgentRuntimeStore((s) => s.runs)
  const hideLauncher = pathname === '/assistant'
  const activeRun = activeRunId ? runs[activeRunId] : null
  const isBusy =
    activeRun?.status === 'running' || activeRun?.status === 'queued'

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'j'
      )
        return

      const target = event.target as HTMLElement | null
      const tagName = target?.tagName?.toLowerCase()
      if (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target?.isContentEditable
      )
        return

      event.preventDefault()
      setOpen(true)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  return (
    <>
      {/* 移动端 FAB */}
      {!hideLauncher && (
        <div className='fixed right-5 bottom-5 z-50 md:hidden'>
          <Button
            type='button'
            aria-label='打开智能助手'
            onClick={() => setOpen(true)}
            className='relative size-12 rounded-full bg-primary p-0 text-primary-foreground shadow-lg transition-transform hover:-translate-y-0.5 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-ring/30'
          >
            <PartyAssistantMark className='size-5' />
            {isBusy && (
              <span className='absolute top-0.5 right-0.5 flex size-2.5'>
                <span className='absolute inline-flex size-full animate-ping rounded-full bg-white/60' />
                <span className='relative inline-flex size-2.5 rounded-full bg-white' />
              </span>
            )}
          </Button>
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className='w-full border-s-0 bg-transparent p-0 shadow-none sm:max-w-[33rem]'>
          <SheetHeader className='sr-only'>
            <SheetTitle>智能助手</SheetTitle>
            <SheetDescription>
              图谱定位、材料筛选与文档检索助手。
            </SheetDescription>
          </SheetHeader>

          <div className='m-2 flex h-[calc(100%-1rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl'>
            {/* 面板头 — 一行搞定 */}
            <div className='flex items-center gap-3 border-b border-border/50 px-4 py-3'>
              <div className='flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                <PartyAssistantMark className='size-4' />
              </div>
              <h2 className='flex-1 text-sm font-semibold text-foreground'>
                智能助手
              </h2>
              {isBusy && (
                <span className='inline-flex items-center gap-1.5 text-[11px] font-medium text-primary'>
                  <span className='relative flex size-1.5'>
                    <span className='absolute inline-flex size-full animate-ping rounded-full bg-primary/40' />
                    <span className='relative inline-flex size-1.5 rounded-full bg-primary' />
                  </span>
                  处理中
                </span>
              )}
            </div>

            <AgentRuntimeWorkspace source='global_launcher' variant='sheet' />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
