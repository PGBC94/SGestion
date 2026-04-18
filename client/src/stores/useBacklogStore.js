import { create } from 'zustand'
import * as backlogApi from '../api/backlog.api.js'

const useBacklogStore = create((set, get) => ({
  tasksByProject: {},  // { [projectId]: Task[] } — backlog tasks only

  fetchBacklog: async (projectId) => {
    const tasks = await backlogApi.getBacklog(projectId)
    set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: tasks } }))
    return tasks
  },

  // Optimistic reorder: update local order immediately, then persist to server
  reorderTasks: async (projectId, reorderedTasks) => {
    // Optimistic update — apply immediately so UI is responsive
    set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: reorderedTasks } }))
    const updates = reorderedTasks.map((t, i) => ({ id: t.id, order: i }))
    try {
      await backlogApi.reorderBacklog(projectId, updates)
    } catch {
      // On error, re-fetch to restore server order
      const tasks = await backlogApi.getBacklog(projectId)
      set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: tasks } }))
    }
  },

  // Remove task from backlog (optimistic — task moved to sprint)
  removeTask: (projectId, taskId) =>
    set((s) => ({
      tasksByProject: {
        ...s.tasksByProject,
        [projectId]: (s.tasksByProject[projectId] ?? []).filter((t) => t.id !== taskId),
      },
    })),

  // Direct setter for optimistic reorder via local state
  setTasks: (projectId, tasks) =>
    set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: tasks } })),
}))

export default useBacklogStore
