import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Network } from 'lucide-react'
import { motion } from 'motion/react'
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d'
import { consumePendingActions, subscribeRoute } from '@/lib/agent-dispatcher'
import { fetchGraph, type PartyGraphNode } from '@/lib/party-api'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

/* Warm, fresh palette matching the overall theme */
const nodeColors: Record<string, string> = {
  Org: '#e77c40',
  Branch: '#d4873e',
  Person: '#34a87d',
  Policy: '#4aaaa5',
  Project: '#d68c2e',
  Activity: '#5ba6d6',
  Indicator: '#e06060',
  Material: '#6b8fd4',
  Capability: '#7cb87c',
}

const nodeLabels: Record<string, string> = {
  Org: '组织',
  Branch: '支部',
  Person: '人员',
  Policy: '政策',
  Project: '项目',
  Activity: '活动',
  Indicator: '指标',
  Material: '材料',
  Capability: '能力',
}

type GraphRenderNode = PartyGraphNode & {
  color: string
  x?: number
  y?: number
}

export function PartyGraph() {
  const graphRef = useRef<ForceGraphMethods | undefined>(undefined)
  const graphContainerRef = useRef<HTMLDivElement | null>(null)
  const [selected, setSelected] = useState<PartyGraphNode | null>(null)
  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 })
  const { data, isLoading } = useQuery({
    queryKey: ['party-graph'],
    queryFn: fetchGraph,
  })

  useEffect(() => {
    const container = graphContainerRef.current
    if (!container) return

    const updateSize = () => {
      setGraphSize({
        width: container.clientWidth,
        height: container.clientHeight,
      })
    }

    updateSize()

    const observer = new ResizeObserver(() => updateSize())
    observer.observe(container)

    return () => observer.disconnect()
  }, [])

  const graphData = useMemo(
    () => ({
      nodes: (data?.nodes || []).map((node) => ({
        ...node,
        color: nodeColors[node.type] || '#94a3b8',
      })),
      // ForceGraph mutates source/target in-place, so each render must receive fresh link objects.
      links: (data?.links || []).map((link) => ({ ...link })),
    }),
    [data]
  )

  useEffect(() => {
    const graph = graphRef.current
    if (!graph || !graphData.nodes.length) return

    const chargeForce = graph.d3Force('charge') as
      | { strength?: (value: number) => unknown }
      | undefined
    const linkForce = graph.d3Force('link') as
      | { distance?: (value: number) => unknown }
      | undefined

    chargeForce?.strength?.(graphSize.width < 640 ? -240 : -400)
    linkForce?.distance?.(graphSize.width < 640 ? 92 : 116)
    graph.d3ReheatSimulation()
  }, [graphData.nodes.length, graphData.links.length, graphSize.width])

  const consumePendingBatch = () => {
    if (!graphData.nodes.length) return
    const pending = consumePendingActions('/graph', 'emit_graph_batch')
    if (!pending || pending.action !== 'emit_graph_batch') return
    for (const step of pending.payload.steps) {
      if (step.command === 'focus_node') {
        const node = graphData.nodes.find((n) => n.id === step.target)
        if (!node) continue
        setSelected(node)
        const x = (node as { x?: number }).x
        const y = (node as { y?: number }).y
        if (typeof x === 'number' && typeof y === 'number') {
          graphRef.current?.centerAt(x, y, 500)
        }
        graphRef.current?.zoom(graphSize.width < 640 ? 2.2 : 2.7, 600)
      } else if (step.command === 'fit_view') {
        graphRef.current?.zoomToFit(500, 56)
      }
      // open_panel: detail panel is always rendered; focus_node already
      // called setSelected, so this step is a no-op in Phase A.
    }
  }

  // Keep a ref to the latest consumer so the route subscription, which is
  // registered once on mount, always invokes the current closure (with the
  // latest graphData / graphSize) when a batch is queued while /graph is
  // already mounted and its engine has settled.
  const consumeRef = useRef(consumePendingBatch)
  useEffect(() => {
    consumeRef.current = consumePendingBatch
  })

  useEffect(() => {
    return subscribeRoute('/graph', () => consumeRef.current())
  }, [])

  return (
    <>
      <Header fixed>
        <div className='flex flex-1 items-center justify-between gap-4'>
          <h1 className='text-lg font-semibold text-foreground'>知识图谱</h1>
          <Badge variant='secondary' className='gap-1.5 rounded-lg px-3 py-1'>
            <Network className='size-3.5' />
            {graphData.nodes.length} 节点 · {graphData.links.length} 关系
          </Badge>
        </div>
      </Header>

      <Main className='grid gap-5 @6xl/content:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.72fr)]'>
        {/* Graph canvas */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <Card className='overflow-hidden rounded-2xl border-0 shadow-sm'>
            <CardContent className='p-0'>
              <div
                ref={graphContainerRef}
                className='h-[64vh] min-h-[22rem] w-full overflow-hidden bg-[#fdfcfa] md:min-h-[24rem]'
              >
                {isLoading ||
                graphSize.width === 0 ||
                graphSize.height === 0 ? (
                  <div className='grid h-full gap-4 p-6'>
                    <Skeleton className='h-full w-full rounded-none' />
                  </div>
                ) : (
                  <ForceGraph2D
                    ref={graphRef}
                    width={graphSize.width}
                    height={graphSize.height}
                    graphData={graphData}
                    backgroundColor='#fdfcfa'
                    nodeLabel={(node) =>
                      `${String(node.label)} · ${nodeLabels[String(node.type)] || String(node.type)}${node.detail ? ` · ${String(node.detail)}` : ''}`
                    }
                    nodeColor={(node) => String(node.color)}
                    nodeRelSize={8}
                    cooldownTicks={120}
                    d3AlphaDecay={0.03}
                    d3VelocityDecay={0.2}
                    linkColor={() => '#e5ddd5'}
                    linkWidth={1.5}
                    linkDirectionalParticles={1}
                    linkDirectionalParticleColor={() => '#d4b896'}
                    linkDirectionalParticleWidth={1.8}
                    onEngineStop={() => {
                      if (!selected) {
                        graphRef.current?.zoomToFit(500, 56)
                      }
                      consumePendingBatch()
                    }}
                    onNodeClick={(node) => {
                      setSelected(node as PartyGraphNode)
                      graphRef.current?.centerAt(
                        (node as { x?: number }).x || 0,
                        (node as { y?: number }).y || 0,
                        500
                      )
                      graphRef.current?.zoom(
                        graphSize.width < 640 ? 2.2 : 2.7,
                        600
                      )
                    }}
                    nodeCanvasObject={(rawNode, ctx, globalScale) => {
                      const node = rawNode as GraphRenderNode
                      const fullLabel = String(node.label)
                      const showLabel =
                        graphSize.width >= 480 ||
                        selected?.id === node.id ||
                        node.type === 'Org' ||
                        node.type === 'Branch'
                      const maxLabelChars = graphSize.width < 480 ? 7 : 18
                      const label =
                        fullLabel.length > maxLabelChars
                          ? `${fullLabel.slice(0, maxLabelChars - 1)}…`
                          : fullLabel
                      const r = graphSize.width < 640 ? 6.5 : 8
                      const fontSize = Math.max(
                        (graphSize.width < 640 ? 9 : 11) / globalScale,
                        3
                      )

                      ctx.shadowColor = 'rgba(0,0,0,0.08)'
                      ctx.shadowBlur = 6
                      ctx.shadowOffsetX = 0
                      ctx.shadowOffsetY = 2

                      ctx.beginPath()
                      ctx.arc(
                        node.x || 0,
                        node.y || 0,
                        r,
                        0,
                        2 * Math.PI,
                        false
                      )
                      ctx.fillStyle = node.color
                      ctx.fill()

                      ctx.shadowColor = 'transparent'
                      ctx.beginPath()
                      ctx.arc(
                        node.x || 0,
                        node.y || 0,
                        r - 2.5,
                        0,
                        2 * Math.PI,
                        false
                      )
                      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
                      ctx.lineWidth = 1
                      ctx.stroke()

                      if (!showLabel) return

                      ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`
                      const labelWidth = ctx.measureText(label).width
                      const roomRight =
                        graphSize.width - ((node.x || 0) + r + 10)
                      const roomLeft = (node.x || 0) - r - 10
                      const drawOnRight =
                        roomRight >= labelWidth || roomRight >= roomLeft

                      ctx.fillStyle = '#3d3630'
                      ctx.textAlign = drawOnRight ? 'left' : 'right'
                      ctx.textBaseline = 'middle'
                      ctx.fillText(
                        label,
                        drawOnRight
                          ? (node.x || 0) + r + 6
                          : (node.x || 0) - r - 6,
                        (node.y || 0) + 1
                      )
                    }}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Right panel */}
        <div className='space-y-5'>
          {/* Legend */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            <Card className='rounded-2xl border-0 shadow-sm'>
              <CardContent className='p-5'>
                <h3 className='mb-3 text-sm font-semibold text-foreground'>
                  节点类型
                </h3>
                {isLoading ? (
                  <div className='grid gap-2 sm:grid-cols-2'>
                    {Array.from({ length: 6 }).map((_, index) => (
                      <Skeleton
                        key={`legend-skeleton-${index}`}
                        className='h-8 rounded-lg'
                      />
                    ))}
                  </div>
                ) : (
                  <div className='flex flex-wrap gap-2'>
                    {Object.entries(nodeColors).map(([type, color]) => (
                      <div
                        key={type}
                        className='flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5'
                      >
                        <span
                          className='inline-block size-2.5 rounded-full'
                          style={{ backgroundColor: color }}
                        />
                        <span className='text-xs font-medium whitespace-nowrap text-foreground'>
                          {nodeLabels[type] || type}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Selected detail */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.15 }}
          >
            <Card className='rounded-2xl border-0 shadow-sm'>
              <CardContent className='p-5'>
                <h3 className='mb-3 text-sm font-semibold text-foreground'>
                  节点详情
                </h3>
                {isLoading ? (
                  <div className='space-y-3'>
                    <Skeleton className='h-5 w-28' />
                    <Skeleton className='h-4 w-full' />
                    <Skeleton className='h-4 w-4/5' />
                  </div>
                ) : selected ? (
                  <div className='space-y-3'>
                    <div className='flex items-center gap-3'>
                      <span
                        className='inline-block size-3 rounded-full'
                        style={{
                          backgroundColor:
                            nodeColors[selected.type] || '#94a3b8',
                        }}
                      />
                      <span className='text-lg font-bold text-foreground'>
                        {selected.label}
                      </span>
                    </div>
                    <div className='space-y-1.5 text-sm text-muted-foreground'>
                      <div>
                        类型：
                        <span className='text-foreground'>
                          {nodeLabels[selected.type] || selected.type}
                        </span>
                      </div>
                      {selected.detail && (
                        <div>
                          说明：
                          <span className='text-foreground'>
                            {selected.detail}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className='flex min-h-32 flex-col items-center justify-center gap-2 py-6 text-center'>
                    <Network className='size-8 text-muted-foreground/60' />
                    <p className='text-sm text-muted-foreground'>
                      点击图谱节点查看详情
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </Main>
    </>
  )
}
