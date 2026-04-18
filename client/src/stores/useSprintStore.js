import { create } from 'zustand'
import * as sprintsApi from '../api/sprints.api.js'

const useSprintStore = create((set, get) => ({
  sprintsByProject: {},   // { [projectId]: Sprint[] }
  activeSprint: null,     // Sprint | null — the single ACTIVE sprint for current project

  fetchSprints: async (projectId) => {
    const sprints = await sprintsApi.getSprints(projectId)
    const active = sprints.find((s) => s.status === 'ACTIVE') ?? null
    set((s) => ({
      sprintsByProject: { ...s.sprintsByProject, [projectId]: sprints },
      activeSprint: active,
    }))
    return sprints
  },

  // Synchronous setter — non-optimistic per D-13: UI does not update until server confirms lifecycle transition
  setActiveSprint: (sprint) => set({ activeSprint: sprint }),

  createSprint: async (projectId, data) => {
    const sprint = await sprintsApi.createSprint(projectId, data)
    set((s) => ({
      sprintsByProject: {
        ...s.sprintsByProject,
        [projectId]: [...(s.sprintsByProject[projectId] ?? []), sprint],
      },
    }))
    return sprint
  },

  removeSprint: (projectId, sprintId) =>
    set((s) => ({
      sprintsByProject: {
        ...s.sprintsByProject,
        [projectId]: (s.sprintsByProject[projectId] ?? []).filter((sp) => sp.id !== sprintId),
      },
      activeSprint: s.activeSprint?.id === sprintId ? null : s.activeSprint,
    })),

  clearProject: (projectId) =>
    set((s) => {
      const next = { ...s.sprintsByProject }
      delete next[projectId]
      return { sprintsByProject: next }
    }),
}))

export default useSprintStore
