import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Files,
  MessageSquareText,
  Network,
  Sparkles,
  Zap,
} from 'lucide-react'
import { motion } from 'motion/react'
import { fetchOverview } from '@/lib/party-api'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

const statIcons = [Network, Zap, BookOpen, BrainCircuit]
const statColors = [
  { bg: 'bg-orange-50', text: 'text-orange-600', bar: 'bg-orange-400' },
  { bg: 'bg-emerald-50', text: 'text-emerald-600', bar: 'bg-emerald-400' },
  { bg: 'bg-amber-50', text: 'text-amber-600', bar: 'bg-amber-400' },
  { bg: 'bg-teal-50', text: 'text-teal-600', bar: 'bg-teal-400' },
]

const quickActions = [
  {
    title: '材料库',
    desc: '浏览政策法规与案例',
    icon: BookOpen,
    href: '/materials',
    gradient: 'from-orange-400/10 to-amber-400/5',
  },
  {
    title: '知识图谱',
    desc: '可视化组织关系网络',
    icon: Network,
    href: '/graph',
    gradient: 'from-emerald-400/10 to-teal-400/5',
  },
  {
    title: '文档库',
    desc: '上传并检索办公文档',
    icon: Files,
    href: '/documents',
    gradient: 'from-sky-400/10 to-blue-400/5',
  },
  {
    title: '智能助手',
    desc: '基于图谱的问答对话',
    icon: MessageSquareText,
    href: '/assistant',
    gradient: 'from-sky-400/10 to-blue-400/5',
  },
]

export function PartyDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['party-overview'],
    queryFn: fetchOverview,
  })

  return (
    <>
      <Header fixed>
        <div className='flex flex-1 items-center justify-between gap-4'>
          <h1 className='text-lg font-semibold text-foreground'>工作台</h1>
        </div>
      </Header>

      <Main className='space-y-8'>
        {/* Hero greeting */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className='relative overflow-hidden rounded-3xl p-8 hero-gradient md:p-10'
        >
          <div className='relative z-10 max-w-xl'>
            <div className='mb-3 flex items-center gap-2'>
              <Sparkles className='size-5 text-orange-500' />
              <span className='text-sm font-medium text-orange-600'>
                数智党建
              </span>
            </div>
            <h2 className='text-2xl font-bold tracking-tight text-foreground md:text-3xl'>
              高校基层党建智能工作台
            </h2>
            <p className='mt-3 text-sm leading-relaxed text-muted-foreground'>
              整合知识图谱、材料管理与 AI 助手，建设高效便捷的基层党务工作流。
            </p>
          </div>
          {/* Decorative circle */}
          <div className='absolute top-0 right-0 size-32 rounded-full bg-orange-200/25 blur-[60px]' />
          <div className='absolute right-16 bottom-0 size-24 rounded-full bg-emerald-200/25 blur-[48px]' />
        </motion.section>

        {/* Stat cards */}
        <section className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <Card
                  key={`dashboard-skeleton-${index}`}
                  className='rounded-2xl border-0 shadow-sm'
                >
                  <CardContent className='space-y-3 p-5 pl-6'>
                    <Skeleton className='h-4 w-20' />
                    <Skeleton className='h-8 w-16' />
                    <Skeleton className='h-3 w-32' />
                  </CardContent>
                </Card>
              ))
            : data?.cards?.map((card, index) => {
                const Icon = statIcons[index] || Network
                const color = statColors[index] || statColors[0]
                return (
                  <motion.div
                    key={card.label}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: index * 0.06 }}
                  >
                    <Card className='group relative overflow-hidden rounded-2xl border-0 bg-card shadow-sm transition-shadow hover:shadow-md'>
                      <div className={`stat-bar ${color.bar}`} />
                      <CardContent className='flex items-center gap-4 p-5 pl-6'>
                        <div className={`icon-pill ${color.bg}`}>
                          <Icon className={`size-5 ${color.text}`} />
                        </div>
                        <div className='min-w-0 flex-1'>
                          <div className='text-xs font-medium text-muted-foreground'>
                            {card.label}
                          </div>
                          <div className='mt-0.5 text-2xl font-bold tracking-tight'>
                            {card.value}
                          </div>
                          <div className='mt-1 text-xs text-muted-foreground'>
                            {card.hint}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
        </section>

        {/* Quick actions + timeline */}
        <section className='grid gap-6 lg:grid-cols-[1.2fr_0.8fr]'>
          {/* Quick actions */}
          <div className='space-y-4'>
            <h3 className='text-sm font-semibold text-foreground'>快速入口</h3>
            <div className='grid gap-3'>
              {quickActions.map((action, index) => (
                <motion.div
                  key={action.title}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.15 + index * 0.06 }}
                >
                  <Link
                    to={action.href}
                    className='group block rounded-2xl focus-visible:ring-4 focus-visible:ring-orange-200 focus-visible:outline-none'
                  >
                    <Card className='group cursor-pointer rounded-2xl border-0 shadow-sm transition-all hover:shadow-md'>
                      <CardContent
                        className={`flex items-center gap-5 bg-gradient-to-r p-5 ${action.gradient}`}
                      >
                        <div className='icon-pill bg-white shadow-sm'>
                          <action.icon className='size-5 text-foreground/70' />
                        </div>
                        <div className='flex-1'>
                          <div className='font-semibold text-foreground'>
                            {action.title}
                          </div>
                          <div className='mt-0.5 text-sm text-muted-foreground'>
                            {action.desc}
                          </div>
                        </div>
                        <ArrowRight className='size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-1' />
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Recent activity */}
          <div className='space-y-4'>
            <h3 className='text-sm font-semibold text-foreground'>最近动态</h3>
            <Card className='rounded-2xl border-0 shadow-sm'>
              <CardContent className='space-y-0 p-0'>
                {isLoading
                  ? Array.from({ length: 3 }).map((_, index) => (
                      <div
                        key={`timeline-skeleton-${index}`}
                        className='space-y-2 border-b border-border/50 p-5 last:border-b-0'
                      >
                        <Skeleton className='h-4 w-3/4' />
                        <Skeleton className='h-3 w-20' />
                      </div>
                    ))
                  : data?.timeline?.map((item, index) => (
                      <motion.div
                        key={item.title}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{
                          duration: 0.3,
                          delay: 0.2 + index * 0.08,
                        }}
                        className='flex items-start gap-4 border-b border-border/50 p-5 last:border-b-0'
                      >
                        <div className='mt-0.5 size-2 shrink-0 rounded-full bg-orange-400' />
                        <div className='flex-1'>
                          <div className='text-sm font-medium text-foreground'>
                            {item.title}
                          </div>
                          <div className='mt-1 text-xs text-muted-foreground'>
                            {item.time}
                          </div>
                        </div>
                      </motion.div>
                    ))}
              </CardContent>
            </Card>
          </div>
        </section>
      </Main>
    </>
  )
}
