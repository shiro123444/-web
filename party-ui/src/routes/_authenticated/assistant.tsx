import { createFileRoute } from '@tanstack/react-router'
import { PartyAssistant } from '@/features/party-assistant'

export const Route = createFileRoute('/_authenticated/assistant')({
  component: PartyAssistant,
})
