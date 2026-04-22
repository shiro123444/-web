import { createFileRoute } from '@tanstack/react-router'
import { PartyDocuments } from '@/features/party-documents'

export const Route = createFileRoute('/_authenticated/documents')({
  component: PartyDocuments,
})
