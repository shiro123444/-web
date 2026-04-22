import { create } from 'zustand'

type DocumentQueryState = {
  query: string
  requestNonce: number
  setQuery: (query: string) => void
  applyQuery: (query: string) => void
}

export const useDocumentQuery = create<DocumentQueryState>()((set) => ({
  query: '',
  requestNonce: 0,
  setQuery: (query) => set({ query }),
  applyQuery: (query) =>
    set((state) => ({
      query,
      requestNonce: state.requestNonce + 1,
    })),
}))
