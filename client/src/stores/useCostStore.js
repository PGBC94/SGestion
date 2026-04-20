import { create } from 'zustand'
import * as costApi from '../api/cost.api.js'

const useCostStore = create((set) => ({
  breakdownByProject: {}, // { [projectId]: developer[] }
  loading: false,

  fetchBreakdown: async (projectId, sprintId = null) => {
    set({ loading: true })
    try {
      const breakdown = await costApi.getCostBreakdown(projectId, sprintId)
      set((s) => ({
        breakdownByProject: { ...s.breakdownByProject, [projectId]: breakdown },
        loading: false,
      }))
      return breakdown
    } catch (err) {
      set((s) => {
        const next = { ...s.breakdownByProject }
        delete next[projectId]
        return { breakdownByProject: next, loading: false }
      })
      throw err
    }
  },

  clearProject: (projectId) =>
    set((s) => {
      const next = { ...s.breakdownByProject }
      delete next[projectId]
      return { breakdownByProject: next }
    }),
}))

export default useCostStore
