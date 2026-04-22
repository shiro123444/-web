import { createFileRoute } from '@tanstack/react-router'
import { PartyMaterials } from '@/features/party-materials'

export const Route = createFileRoute('/_authenticated/materials')({
  component: PartyMaterials,
})
