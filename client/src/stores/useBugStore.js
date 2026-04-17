import { create } from 'zustand'
import * as bugsApi from '../api/bugs.api.js'

const useBugStore = create((set) => ({
  bugByTask: {},

  fetchBug: async (taskId) => {
    try {
      const bug = await bugsApi.getBug(taskId)
      set((s) => ({ bugByTask: { ...s.bugByTask, [taskId]: bug } }))
      return bug
    } catch (err) {
      if (err.response?.status === 404) {
        set((s) => ({ bugByTask: { ...s.bugByTask, [taskId]: null } }))
        return null
      }
      throw err
    }
  },

  createBug: async (taskId, data) => {
    const bug = await bugsApi.createBug(taskId, data)
    set((s) => ({ bugByTask: { ...s.bugByTask, [taskId]: bug } }))
    return bug
  },

  updateBug: async (id, taskId, data) => {
    const bug = await bugsApi.updateBug(id, data)
    set((s) => ({ bugByTask: { ...s.bugByTask, [taskId]: bug } }))
    return bug
  },

  deleteBug: async (id, taskId) => {
    await bugsApi.deleteBug(id)
    set((s) => ({ bugByTask: { ...s.bugByTask, [taskId]: null } }))
  },
}))

export default useBugStore
