import { createFileRoute } from '@tanstack/react-router'
import { PartyDashboard } from '@/features/party-dashboard'

export const Route = createFileRoute('/_authenticated/')({
  component: PartyDashboard,
})
