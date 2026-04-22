import { cn } from '@/lib/utils'

type PartyAssistantMarkProps = {
  className?: string
}

/**
 * 党建智能助手品牌标识 — 四角星
 * 全局统一使用，不再混用 lucide 通用图标。
 */
export function PartyAssistantMark({ className }: PartyAssistantMarkProps) {
  return (
    <svg
      viewBox='0 0 24 24'
      fill='none'
      aria-hidden='true'
      className={cn('size-5', className)}
    >
      <path
        d='M12 3L14.5 9.5L21 12L14.5 14.5L12 21L9.5 14.5L3 12L9.5 9.5L12 3Z'
        fill='currentColor'
      />
    </svg>
  )
}
