import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function AssistantMarkdown({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <p className='mb-3 last:mb-0'>{children}</p>,
        ul: ({ children }) => (
          <ul className='mb-3 list-disc space-y-1 ps-5 last:mb-0'>{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className='mb-3 list-decimal space-y-1 ps-5 last:mb-0'>{children}</ol>
        ),
        li: ({ children }) => <li className='leading-7'>{children}</li>,
        strong: ({ children }) => (
          <strong className='font-semibold text-foreground'>{children}</strong>
        ),
        code: ({ children }) => (
          <code className='rounded bg-black/5 px-1.5 py-0.5 text-[0.92em]'>
            {children}
          </code>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  )
}
