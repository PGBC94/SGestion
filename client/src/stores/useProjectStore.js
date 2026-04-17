import { create } from 'zustand'

const useProjectStore = create((set) => ({
  projects: [],
  currentProject: null,

  setProjects: (projects) => set({ projects }),

  setCurrentProject: (project) => set({ currentProject: project }),

  addProject: (project) => set((s) => ({ projects: [project, ...s.projects] })),

  updateProject: (id, data) =>
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...p, ...data } : p)),
      currentProject:
        s.currentProject?.id === id ? { ...s.currentProject, ...data } : s.currentProject,
    })),

  removeProject: (id) =>
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      currentProject: s.currentProject?.id === id ? null : s.currentProject,
    })),
}))

export default useProjectStore
