import { createFileRoute } from '@tanstack/react-router'
import { PartyGraph } from '@/features/party-graph'

export const Route = createFileRoute('/_authenticated/graph')({
  component: PartyGraph,
})
