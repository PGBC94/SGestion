import { create } from 'zustand'
import * as analyticsApi from '../api/analytics.api.js'

const useAnalyticsStore = create((set) => ({
  analyticsByProject: {}, // { [projectId]: developer[] }
  loading: false,

  fetchAnalytics: async (projectId, sprintId = null) => {
    set({ loading: true })
    try {
      const data = await analyticsApi.getSprintAnalytics(projectId, sprintId)
      set((s) => ({
        analyticsByProject: { ...s.analyticsByProject, [projectId]: data },
        loading: false,
      }))
      return data
    } catch (err) {
      set((s) => {
        const next = { ...s.analyticsByProject }
        delete next[projectId]
        return { analyticsByProject: next, loading: false }
      })
      throw err
    }
  },

  clearProject: (projectId) =>
    set((s) => {
      const next = { ...s.analyticsByProject }
      delete next[projectId]
      return { analyticsByProject: next }
    }),
}))

export default useAnalyticsStore
