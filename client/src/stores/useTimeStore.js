import { create } from 'zustand'
import * as timeLogsApi from '../api/timeLogs.api.js'

const useTimeStore = create((set, get) => ({
  activeLog: null, // { id, taskId, taskTitle, projectId, startedAt }
  isRunning: false,
  elapsed: 0,

  setActiveLog: (log) => {
    if (!log) {
      set({ activeLog: null, isRunning: false, elapsed: 0 })
      return
    }
    const elapsed = Math.floor((Date.now() - new Date(log.startedAt).getTime()) / 1000)
    set({ activeLog: log, isRunning: true, elapsed })
  },

  tick: () => {
    set((s) => ({ elapsed: s.elapsed + 1 }))
  },

  startTimer: async (taskId, taskTitle, projectId) => {
    const log = await timeLogsApi.startTimer(taskId)
    set({
      activeLog: { id: log.id, taskId, taskTitle, projectId, startedAt: log.startedAt },
      isRunning: true,
      elapsed: 0,
    })
    return log
  },

  stopTimer: async () => {
    const { activeLog } = get()
    if (!activeLog) return null
    const log = await timeLogsApi.stopTimer(activeLog.id)
    set({ activeLog: null, isRunning: false, elapsed: 0 })
    return log
  },
}))

export default useTimeStore
