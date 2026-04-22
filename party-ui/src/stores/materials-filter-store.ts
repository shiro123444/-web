import { create } from 'zustand'

type MaterialsFilter = {
  keyword?: string
  matchField?: 'all' | 'tags'
}

type MaterialsFilterState = {
  keyword: string
  matchField: 'all' | 'tags'
  setKeyword: (keyword: string) => void
  applyFilter: (filter: MaterialsFilter) => void
}

export const useMaterialsFilter = create<MaterialsFilterState>()((set) => ({
  keyword: '',
  matchField: 'all',
  setKeyword: (keyword) => set({ keyword, matchField: 'all' }),
  applyFilter: (filter) => {
    set((state) => ({
      keyword:
        typeof filter.keyword === 'string' ? filter.keyword : state.keyword,
      matchField:
        filter.matchField === 'tags' || filter.matchField === 'all'
          ? filter.matchField
          : state.matchField,
    }))
  },
}))
