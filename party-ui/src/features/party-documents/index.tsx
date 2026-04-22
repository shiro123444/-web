import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CheckCircle2,
  FileSearch,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { motion } from 'motion/react'
import {
  deleteDocument,
  fetchDocuments,
  getDocumentDownloadUrl,
  queryDocuments,
  uploadDocument,
  type PartyDocumentQueryResult,
} from '@/lib/party-api'
import { useDocumentQuery } from '@/stores/document-query-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

const typeIcons: Record<string, React.ElementType> = {
  pdf: FileText,
  docx: FileText,
  txt: FileText,
  md: FileText,
  pptx: Presentation,
  xlsx: FileSpreadsheet,
}

const statusLabels: Record<string, string> = {
  uploaded: '已上传',
  indexing: '索引中',
  indexed: '已索引',
  no_chunks: '无内容',
  index_failed: '索引失败',
}

export function PartyDocuments() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const searchQuery = useDocumentQuery((s) => s.query)
  const requestNonce = useDocumentQuery((s) => s.requestNonce)
  const setSearchQuery = useDocumentQuery((s) => s.setQuery)
  const [querying, setQuerying] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [flashMessage, setFlashMessage] = useState('')
  const [results, setResults] = useState<PartyDocumentQueryResult[]>([])

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['party-documents'],
    queryFn: fetchDocuments,
    refetchInterval: 5000,
  })

  const indexedCount = useMemo(
    () => (data || []).filter((item) => item.is_indexed).length,
    [data]
  )

  const handleQuery = async (value?: string) => {
    const q = (value ?? searchQuery).trim()
    if (!q) return
    setQuerying(true)
    try {
      const next = await queryDocuments({ query: q, limit: 8 })
      setResults(next)
      setFlashMessage(next.length > 0 ? `已命中 ${next.length} 条结果` : '未命中相关片段')
    } catch (error) {
      setFlashMessage(String(error))
    } finally {
      setQuerying(false)
    }
  }

  useEffect(() => {
    if (requestNonce === 0 || !searchQuery.trim()) return
    const timer = window.setTimeout(() => {
      void handleQuery(searchQuery)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [requestNonce, searchQuery])

  const handleUploadClick = () => fileInputRef.current?.click()

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.length === 0) return

    setUploading(true)
    let success = 0
    for (const file of files) {
      try {
        await uploadDocument(file, {
          title: file.name.replace(/\.[^.]+$/, ''),
        })
        success += 1
      } catch (error) {
        setFlashMessage(`上传失败：${String(error)}`)
      }
    }
    if (success > 0) {
      setFlashMessage(`已上传 ${success} 份文档，正在后台索引`)
      await refetch()
    }
    setUploading(false)
  }

  const handleDelete = async (id: string) => {
    await deleteDocument(id)
    setResults((prev) => prev.filter((item) => item.document_id !== id))
    await refetch()
  }

  return (
    <>
      <Header fixed>
        <div className='flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <h1 className='text-lg font-semibold text-foreground'>文档库</h1>
          <div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
            <div className='relative w-full sm:w-80'>
              <Search className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleQuery(searchQuery)
                }}
                placeholder='检索上传文档中的内容…'
                className='rounded-xl border-0 bg-muted pl-9 shadow-none'
              />
            </div>
            <Button
              type='button'
              onClick={() => void handleQuery(searchQuery)}
              disabled={!searchQuery.trim() || querying}
              className='rounded-xl bg-orange-500 text-white hover:bg-orange-600'
            >
              {querying ? <Loader2 className='size-4 animate-spin' /> : <FileSearch className='size-4' />}
              检索
            </Button>
            <Button type='button' variant='outline' onClick={handleUploadClick} className='rounded-xl'>
              {uploading ? <Loader2 className='size-4 animate-spin' /> : <Upload className='size-4' />}
              上传
            </Button>
            <input
              ref={fileInputRef}
              type='file'
              multiple
              accept='.pdf,.docx,.pptx,.xlsx,.txt,.md'
              className='hidden'
              onChange={handleUpload}
            />
          </div>
        </div>
      </Header>

      <Main className='space-y-6'>
        <div className='flex flex-wrap items-center gap-3 text-sm text-muted-foreground'>
          <span>
            共 <span className='font-semibold text-foreground'>{data?.length || 0}</span> 份文档
          </span>
          <span className='text-border'>·</span>
          <span>
            已索引 <span className='font-semibold text-foreground'>{indexedCount}</span> 份
          </span>
          {flashMessage && (
            <>
              <span className='text-border'>·</span>
              <span>{flashMessage}</span>
            </>
          )}
        </div>

        {results.length > 0 && (
          <section className='space-y-3'>
            <h2 className='text-sm font-semibold text-foreground'>检索结果</h2>
            <div className='grid gap-3'>
              {results.map((item, index) => (
                <motion.div
                  key={`${item.document_id}-${index}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className='rounded-2xl border-0 shadow-sm'>
                    <CardContent className='space-y-3 p-5'>
                      <div className='flex items-start justify-between gap-3'>
                        <div>
                          <h3 className='font-semibold text-foreground'>{item.document_title}</h3>
                          <p className='text-xs text-muted-foreground'>
                            {item.location || item.heading || item.file_type}
                          </p>
                        </div>
                        <Badge variant='secondary' className='rounded-lg px-2.5 py-1'>
                          score {item.score.toFixed(2)}
                        </Badge>
                      </div>
                      <p className='text-sm leading-6 text-muted-foreground'>{item.content}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        <section className='grid gap-4 lg:grid-cols-2 @6xl/content:grid-cols-3'>
          {isLoading
            ? Array.from({ length: 6 }).map((_, index) => (
                <Card key={index} className='rounded-2xl border-0 shadow-sm'>
                  <CardContent className='space-y-4 p-5'>
                    <Skeleton className='h-5 w-2/3' />
                    <Skeleton className='h-4 w-full' />
                    <Skeleton className='h-4 w-1/2' />
                  </CardContent>
                </Card>
              ))
            : (data || []).map((item) => {
                const Icon = typeIcons[item.file_type] || FileText
                return (
                  <Card key={item.id} className='rounded-2xl border-0 shadow-sm'>
                    <CardContent className='space-y-4 p-5'>
                      <div className='flex items-start justify-between gap-3'>
                        <div className='flex items-start gap-3'>
                          <div className='icon-pill bg-orange-50'>
                            <Icon className='size-5 text-orange-600' />
                          </div>
                          <div>
                            <h3 className='font-semibold text-foreground'>{item.title}</h3>
                            <p className='mt-1 text-xs text-muted-foreground'>
                              {item.file_type.toUpperCase()} · {Math.round(item.file_size / 1024)} KB
                            </p>
                          </div>
                        </div>
                        <Badge variant='outline' className='rounded-lg px-2 py-0.5 text-xs'>
                          {statusLabels[item.status] || item.status}
                        </Badge>
                      </div>

                      <p className='min-h-10 text-sm leading-6 text-muted-foreground'>
                        {item.description || '上传后将自动切分并建立可检索片段。'}
                      </p>

                      <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                        {item.is_indexed ? (
                          <>
                            <CheckCircle2 className='size-3.5 text-emerald-500' />
                            <span>{item.chunks_count} 个片段</span>
                            {item.extraction_method && <span>· {item.extraction_method}</span>}
                          </>
                        ) : (
                          <span>{item.error_message || '等待后台处理'}</span>
                        )}
                      </div>

                      <div className='flex items-center gap-2'>
                        <a
                          href={getDocumentDownloadUrl(item.id)}
                          className='inline-flex items-center rounded-lg bg-muted px-3 py-2 text-sm text-foreground transition-colors hover:bg-orange-50'
                        >
                          下载
                        </a>
                        <button
                          type='button'
                          onClick={() => void handleDelete(item.id)}
                          className='inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600'
                        >
                          <Trash2 className='size-4' />
                          删除
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
        </section>
      </Main>
    </>
  )
}
