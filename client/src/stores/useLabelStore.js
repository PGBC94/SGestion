import { create } from 'zustand'
import * as labelsApi from '../api/labels.api.js'

const useLabelStore = create((set) => ({
  labelsByProject: {},

  fetchLabels: async (projectId) => {
    const labels = await labelsApi.getLabels(projectId)
    set((s) => ({ labelsByProject: { ...s.labelsByProject, [projectId]: labels } }))
    return labels
  },

  createLabel: async (projectId, data) => {
    const label = await labelsApi.createLabel(projectId, data)
    set((s) => ({
      labelsByProject: {
        ...s.labelsByProject,
        [projectId]: [...(s.labelsByProject[projectId] ?? []), label],
      },
    }))
    return label
  },

  updateLabel: async (id, projectId, data) => {
    const label = await labelsApi.updateLabel(id, data)
    set((s) => ({
      labelsByProject: {
        ...s.labelsByProject,
        [projectId]: (s.labelsByProject[projectId] ?? []).map((l) =>
          l.id === id ? label : l
        ),
      },
    }))
    return label
  },

  deleteLabel: async (id, projectId) => {
    await labelsApi.deleteLabel(id)
    set((s) => ({
      labelsByProject: {
        ...s.labelsByProject,
        [projectId]: (s.labelsByProject[projectId] ?? []).filter((l) => l.id !== id),
      },
    }))
  },
}))

export default useLabelStore
