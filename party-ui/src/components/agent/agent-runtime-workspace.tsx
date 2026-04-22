import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Loader2 } from 'lucide-react'
import { PartyAssistantMark } from '@/components/icons/party-assistant-mark'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { createAgentRun } from '@/lib/agent-runtime-api'
import { cn } from '@/lib/utils'
import { useAgentRuntimeStore } from '@/stores/agent-runtime-store'
import { AssistantMarkdown } from './assistant-markdown'

type AgentRuntimeWorkspaceProps = {
  source: string
  variant?: 'sheet' | 'page'
}

const suggestions = [
  '带我看教师第一党支部的关系',
  '找一下人工智能相关的政策材料',
  '找一下党委工作要点文档',
  '组织生活覆盖率如何提升？',
]

const statusMeta = {
  queued: { label: '准备中', tone: 'bg-muted text-muted-foreground' },
  running: { label: '进行中', tone: 'bg-primary/10 text-primary' },
  completed: {
    label: '已完成',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
  },
  failed: { label: '需重试', tone: 'bg-destructive/10 text-destructive' },
} as const

function formatRunTime(timestamp?: number) {
  if (!timestamp) return ''

  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp)
}

function MessageAvatar({ role }: { role: 'assistant' | 'user' }) {
  return (
    <div
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-xs',
        role === 'user'
          ? 'bg-primary/10 font-medium text-primary'
          : 'bg-muted text-muted-foreground'
      )}
    >
      {role === 'user' ? (
        '您'
      ) : (
        <PartyAssistantMark className='size-3.5' />
      )}
    </div>
  )
}

function EmptyWorkspace({
  onSuggestionClick,
}: {
  onSuggestionClick: (value: string) => void
}) {
  return (
    <div className='flex h-full flex-col items-center justify-center gap-5 px-6 py-10 text-center'>
      <div className='flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
        <PartyAssistantMark className='size-5' />
      </div>
      <div className='space-y-1'>
        <h3 className='text-base font-semibold text-foreground'>
          有什么可以帮您？
        </h3>
        <p className='text-sm text-muted-foreground'>
          图谱定位 · 材料筛选 · 文档检索
        </p>
      </div>
      <div className='flex max-w-md flex-wrap justify-center gap-2'>
        {suggestions.map((item) => (
          <button
            key={item}
            type='button'
            onClick={() => onSuggestionClick(item)}
            className='rounded-full border border-border px-3.5 py-2 text-sm text-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  )
}

export function AgentRuntimeWorkspace({
  source,
  variant = 'page',
}: AgentRuntimeWorkspaceProps) {
  const activeRunId = useAgentRuntimeStore((s) => s.activeRunId)
  const setActiveRun = useAgentRuntimeStore((s) => s.setActiveRun)
  const createRunInStore = useAgentRuntimeStore((s) => s.createRun)
  const appendUserMessage = useAgentRuntimeStore((s) => s.appendUserMessage)
  const orderedRunIds = useAgentRuntimeStore((s) => s.orderedRunIds)
  const runs = useAgentRuntimeStore((s) => s.runs)

  const [prompt, setPrompt] = useState('')
  const [submitError, setSubmitError] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const activeRun = activeRunId ? runs[activeRunId] : null
  const isRunning = activeRun?.status === 'running'
  const lastMessageContent =
    activeRun?.messages[activeRun.messages.length - 1]?.content ?? ''
  const recentRunIds = useMemo(
    () => orderedRunIds.slice(0, variant === 'sheet' ? 3 : 6),
    [orderedRunIds, variant]
  )

  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [activeRunId, activeRun?.messages.length, lastMessageContent])

  const handleSend = async (seedText?: string) => {
    const value = (seedText || prompt).trim()
    if (!value || isRunning) return

    setSubmitError('')

    try {
      const { run_id } = await createAgentRun(value, source)
      createRunInStore(run_id, value, source)
      appendUserMessage(run_id, value)
      setActiveRun(run_id)
      setPrompt('')
    } catch (error) {
      setSubmitError(`助手暂时不可用：${String(error)}`)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void handleSend()
    }
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col',
        variant !== 'sheet' && 'gap-4'
      )}
    >
      {/* === 页面模式：任务概览 === */}
      {variant !== 'sheet' && (
        <section className='rounded-2xl border border-border/60 bg-card p-5'>
          <div className='flex items-start justify-between gap-4'>
            <div className='flex min-w-0 items-start gap-3'>
              <div className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
                <PartyAssistantMark className='size-5' />
              </div>
              <div className='min-w-0'>
                <h2 className='text-base font-semibold text-foreground'>
                  {activeRun?.prompt || '智能助手工作区'}
                </h2>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {activeRun?.lastReceipt ||
                    '从这里继续最近任务，或发起新的联动。'}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium',
                activeRun
                  ? statusMeta[activeRun.status].tone
                  : 'bg-muted text-muted-foreground'
              )}
            >
              {activeRun ? statusMeta[activeRun.status].label : '空闲'}
            </span>
          </div>

          {recentRunIds.length > 0 && (
            <div className='mt-4 flex gap-2 overflow-x-auto'>
              {recentRunIds.map((runId) => {
                const run = runs[runId]
                if (!run) return null

                return (
                  <button
                    key={runId}
                    type='button'
                    onClick={() => setActiveRun(runId)}
                    className={cn(
                      'min-w-40 shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
                      runId === activeRunId
                        ? 'border-primary/30 bg-primary/5'
                        : 'border-border hover:border-primary/20 hover:bg-muted/50'
                    )}
                  >
                    <p className='line-clamp-1 text-sm font-medium text-foreground'>
                      {run.prompt}
                    </p>
                    <p className='mt-1 text-[11px] text-muted-foreground'>
                      {statusMeta[run.status].label} ·{' '}
                      {formatRunTime(run.updatedAt)}
                    </p>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* === 对话主体 === */}
      <section
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          variant !== 'sheet' && 'rounded-2xl border border-border/60 bg-card'
        )}
      >
        {/* sheet 模式：紧凑任务栏 */}
        {variant === 'sheet' && activeRun && (
          <div className='border-b border-border/50 px-4 py-3'>
            <div className='flex items-center justify-between gap-3'>
              <p className='line-clamp-1 text-sm text-foreground'>
                {activeRun.prompt}
              </p>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
                  statusMeta[activeRun.status].tone
                )}
              >
                {statusMeta[activeRun.status].label}
              </span>
            </div>

            {recentRunIds.length > 1 && (
              <div className='mt-2 flex gap-1.5 overflow-x-auto'>
                {recentRunIds.map((runId) => {
                  const run = runs[runId]
                  if (!run || runId === activeRunId) return null

                  return (
                    <button
                      key={runId}
                      type='button'
                      onClick={() => setActiveRun(runId)}
                      className='shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
                    >
                      {run.prompt}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* 消息区 */}
        <div
          ref={scrollRef}
          className={cn(
            'flex-1 overflow-y-auto px-4 py-4',
            activeRun?.messages.length
              ? 'space-y-4'
              : 'flex items-center justify-center'
          )}
        >
          {activeRun?.messages.length ? (
            <>
              {activeRun.messages.map((message, index) => {
                const isUser = message.role === 'user'

                return (
                  <div
                    key={`${message.role}-${index}`}
                    className={cn(
                      'flex gap-2.5',
                      isUser ? 'justify-end' : 'justify-start'
                    )}
                  >
                    {!isUser && <MessageAvatar role='assistant' />}

                    <div
                      className={cn(
                        'max-w-[85%]',
                        isUser && 'flex flex-col items-end'
                      )}
                    >
                      <div
                        className={cn(
                          'px-3.5 py-2.5 text-sm leading-relaxed',
                          isUser
                            ? 'chat-bubble-user'
                            : 'chat-bubble-assistant'
                        )}
                      >
                        {!message.content ? (
                          <span className='flex items-center gap-2 text-muted-foreground'>
                            <Loader2 className='size-3.5 animate-spin' />
                            正在整理…
                          </span>
                        ) : isUser ? (
                          message.content
                        ) : (
                          <AssistantMarkdown content={message.content} />
                        )}
                      </div>
                      {!isUser && activeRun.updatedAt ? (
                        <p className='mt-1 px-1 text-[11px] text-muted-foreground'>
                          {formatRunTime(activeRun.updatedAt)}
                        </p>
                      ) : null}
                    </div>

                    {isUser && <MessageAvatar role='user' />}
                  </div>
                )
              })}

              {/* 对话后续建议 */}
              {!isRunning && (
                <div className='flex flex-wrap gap-2 pt-1'>
                  {suggestions.slice(0, 3).map((item) => (
                    <button
                      key={item}
                      type='button'
                      onClick={() => setPrompt(item)}
                      className='rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <EmptyWorkspace
              onSuggestionClick={(value) => void handleSend(value)}
            />
          )}
        </div>

        {/* 输入区 */}
        <div className='border-t border-border/50 p-3'>
          {submitError && (
            <div className='mb-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive'>
              {submitError}
            </div>
          )}

          <div className='flex items-end gap-2'>
            <Textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='输入问题…'
              className='min-h-[2.5rem] max-h-32 resize-none rounded-xl border-border/70 bg-muted/40 px-3.5 py-2.5 text-sm shadow-none focus-visible:bg-background'
              rows={variant === 'sheet' ? 1 : 2}
            />
            <Button
              type='button'
              onClick={() => void handleSend()}
              disabled={!prompt.trim() || isRunning}
              size='icon'
              className='size-9 shrink-0 rounded-xl'
            >
              {isRunning ? (
                <Loader2 className='size-4 animate-spin' />
              ) : (
                <ArrowUp className='size-4' />
              )}
            </Button>
          </div>
          <p className='mt-1.5 px-1 text-[11px] text-muted-foreground'>
            Enter 发送，Shift+Enter 换行
          </p>
        </div>
      </section>
    </div>
  )
}
