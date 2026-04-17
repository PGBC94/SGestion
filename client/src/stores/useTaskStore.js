import { create } from 'zustand'
import * as tasksApi from '../api/tasks.api.js'

const useTaskStore = create((set, get) => ({
  tasksByProject: {},
  selectedTaskId: null,
  fullTask: null,
  filters: {
    type: '',
    priority: '',
    assigneeId: '',
    labelId: '',
    search: '',
  },

  fetchTasks: async (projectId) => {
    const { filters } = get()
    const params = {}
    if (filters.type) params.type = filters.type
    if (filters.priority) params.priority = filters.priority
    if (filters.assigneeId) params.assigneeId = filters.assigneeId
    if (filters.labelId) params.labelId = filters.labelId
    if (filters.search) params.search = filters.search

    const tasks = await tasksApi.getTasks(projectId, params)
    set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: tasks } }))
    return tasks
  },

  createTask: async (projectId, data) => {
    const task = await tasksApi.createTask(projectId, data)
    set((s) => ({
      tasksByProject: {
        ...s.tasksByProject,
        [projectId]: [task, ...(s.tasksByProject[projectId] ?? [])],
      },
    }))
    return task
  },

  updateTask: async (id, data) => {
    const task = await tasksApi.updateTask(id, data)
    set((s) => {
      const updated = {}
      for (const [pid, tasks] of Object.entries(s.tasksByProject)) {
        updated[pid] = tasks.map((t) => (t.id === id ? { ...t, ...task } : t))
      }
      return {
        tasksByProject: updated,
        fullTask: s.fullTask?.id === id ? { ...s.fullTask, ...task } : s.fullTask,
      }
    })
    return task
  },

  deleteTask: async (id) => {
    await tasksApi.deleteTask(id)
    set((s) => {
      const updated = {}
      for (const [pid, tasks] of Object.entries(s.tasksByProject)) {
        updated[pid] = tasks.filter((t) => t.id !== id)
      }
      return {
        tasksByProject: updated,
        selectedTaskId: s.selectedTaskId === id ? null : s.selectedTaskId,
        fullTask: s.fullTask?.id === id ? null : s.fullTask,
      }
    })
  },

  // Optimistic update for drag & drop
  moveTask: (id, newStatus, projectId) => {
    set((s) => {
      const tasks = s.tasksByProject[projectId] ?? []
      return {
        tasksByProject: {
          ...s.tasksByProject,
          [projectId]: tasks.map((t) => (t.id === id ? { ...t, status: newStatus } : t)),
        },
      }
    })
  },

  setSelectedTask: async (id) => {
    if (!id) {
      set({ selectedTaskId: null, fullTask: null })
      return
    }
    set({ selectedTaskId: id })
    const task = await tasksApi.getTask(id)
    set({ fullTask: task })
  },

  refreshFullTask: async () => {
    const { selectedTaskId } = get()
    if (!selectedTaskId) return
    const task = await tasksApi.getTask(selectedTaskId)
    set({ fullTask: task })
  },

  setFilters: (filters) => set({ filters }),

  clearFilters: () =>
    set({ filters: { type: '', priority: '', assigneeId: '', labelId: '', search: '' } }),
}))

export default useTaskStore
