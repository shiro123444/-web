import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BookMarked,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Plus,
  Search,
} from 'lucide-react'
import { motion } from 'motion/react'
import { fetchMaterials } from '@/lib/party-api'
import { useMaterialsFilter } from '@/stores/materials-filter-store'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

const typeIcons: Record<string, React.ElementType> = {
  政策法规: BookMarked,
  研究报告: Layers,
  任务督办: Clock,
  党务文书: FileText,
}

const statusStyle: Record<
  string,
  { className: string; icon: React.ElementType }
> = {
  已入库: {
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  已切片: {
    className: 'bg-orange-50 text-orange-700 border-orange-200',
    icon: Layers,
  },
  待审阅: {
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock,
  },
  示例数据: {
    className: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: FileText,
  },
}

export function PartyMaterials() {
  const keyword = useMaterialsFilter((s) => s.keyword)
  const matchField = useMaterialsFilter((s) => s.matchField)
  const setKeyword = useMaterialsFilter((s) => s.setKeyword)
  const { data, isLoading } = useQuery({
    queryKey: ['party-materials'],
    queryFn: fetchMaterials,
  })

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return data || []
    return (data || []).filter((item) =>
      (matchField === 'tags'
        ? item.tags.join(' ')
        : [item.title, item.type, item.status, item.tags.join(' ')].join(' ')
      )
        .toLowerCase()
        .includes(q)
    )
  }, [data, keyword, matchField])

  return (
    <>
      <Header fixed>
        <div className='flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4'>
          <h1 className='shrink-0 text-lg font-semibold whitespace-nowrap text-foreground'>
            材料库
          </h1>
          <div className='relative w-full sm:max-w-xs'>
            <Search className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='搜索材料…'
              className='rounded-xl border-0 bg-muted pl-9 shadow-none'
            />
          </div>
        </div>
      </Header>

      <Main className='space-y-6'>
        {/* Summary bar */}
        {isLoading ? (
          <div className='flex items-center gap-3'>
            <Skeleton className='size-5 rounded-full' />
            <Skeleton className='h-4 w-28' />
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className='flex items-center gap-3'
          >
            <BookMarked className='size-5 text-orange-500' />
            <span className='text-sm text-muted-foreground'>
              共{' '}
              <span className='font-semibold text-foreground'>
                {filtered.length}
              </span>{' '}
              条材料
            </span>
          </motion.div>
        )}

        {/* Material cards */}
        <section className='grid gap-4 lg:grid-cols-2 @6xl/content:grid-cols-3'>
          {isLoading
            ? Array.from({ length: 6 }).map((_, index) => (
                <Card
                  key={`material-skeleton-${index}`}
                  className='rounded-2xl border-0 shadow-sm'
                >
                  <CardContent className='space-y-4 p-5'>
                    <div className='flex gap-4'>
                      <Skeleton className='size-11 rounded-2xl' />
                      <div className='min-w-0 flex-1 space-y-3'>
                        <Skeleton className='h-5 w-3/4' />
                        <Skeleton className='h-4 w-full' />
                        <div className='flex gap-2'>
                          <Skeleton className='h-5 w-14 rounded-md' />
                          <Skeleton className='h-5 w-18 rounded-md' />
                        </div>
                        <Skeleton className='h-3 w-32' />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            : filtered.map((item, index) => {
                const TypeIcon = typeIcons[item.type] || FileText
                const sStatus =
                  statusStyle[item.status] || statusStyle['示例数据']
                const StatusIcon = sStatus.icon

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.04 }}
                  >
                    <Card className='group rounded-2xl border-0 shadow-sm transition-all hover:shadow-md'>
                      <CardContent className='p-0'>
                        <div className='flex gap-4 p-5'>
                          {/* Icon */}
                          <div className='mt-0.5 icon-pill bg-orange-50'>
                            <TypeIcon className='size-5 text-orange-600' />
                          </div>

                          {/* Content */}
                          <div className='min-w-0 flex-1 space-y-2'>
                            <div className='flex items-start justify-between gap-3'>
                              <h3 className='leading-snug font-semibold text-foreground'>
                                {item.title}
                              </h3>
                              <Badge
                                variant='outline'
                                className={`shrink-0 gap-1 rounded-lg border px-2 py-0.5 text-xs ${sStatus.className}`}
                              >
                                <StatusIcon className='size-3' />
                                {item.status}
                              </Badge>
                            </div>

                            <div className='flex flex-wrap gap-1.5'>
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className='rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground'
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>

                            <div className='flex items-center gap-3 text-xs text-muted-foreground'>
                              <span>{item.type}</span>
                              <span className='text-border'>·</span>
                              <span>{item.updatedAt}</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}

          {!isLoading &&
            !keyword.trim() &&
            filtered.length > 0 &&
            filtered.length < 6 && (
              <Card className='rounded-2xl border border-dashed border-orange-200 bg-orange-50/35 shadow-none'>
                <CardContent className='flex h-full min-h-52 flex-col justify-between p-5'>
                  <div className='space-y-4'>
                    <div className='icon-pill bg-white/80 shadow-sm'>
                      <Plus className='size-5 text-orange-600' />
                    </div>
                    <div className='space-y-2'>
                      <h3 className='text-lg font-semibold text-foreground'>
                        继续补充材料
                      </h3>
                      <p className='text-sm leading-6 text-muted-foreground'>
                        可以再接入政策法规、典型案例或支部文书，让材料库在大屏下更饱满，也更适合后续智能检索。
                      </p>
                    </div>
                  </div>
                  <p className='text-xs font-medium tracking-[0.12em] text-orange-600/80 uppercase'>
                    Next Step
                  </p>
                </CardContent>
              </Card>
            )}

          {!isLoading && filtered.length === 0 && (
            <Card className='rounded-2xl border-0 shadow-sm lg:col-span-2 @6xl/content:col-span-3'>
              <CardContent className='flex flex-col items-center gap-3 py-12 text-center'>
                <Search className='size-8 text-muted-foreground/60' />
                <div className='space-y-1'>
                  <p className='text-sm font-medium text-foreground'>
                    未找到匹配材料
                  </p>
                  <p className='text-sm text-muted-foreground'>
                    可以尝试搜索标题、标签或材料类型
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </section>
      </Main>
    </>
  )
}
