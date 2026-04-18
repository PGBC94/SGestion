import { create } from 'zustand'

const useCompanyStore = create((set) => ({
  companies: [],
  currentCompany: null,

  setCompanies: (companies) => set({ companies }),

  setCurrentCompany: (company) => set({ currentCompany: company }),

  addCompany: (company) =>
    set((s) => ({ companies: [company, ...s.companies] })),

  updateCompany: (id, data) =>
    set((s) => ({
      companies: s.companies.map((c) => (c.id === id ? { ...c, ...data } : c)),
      currentCompany:
        s.currentCompany?.id === id
          ? { ...s.currentCompany, ...data }
          : s.currentCompany,
    })),

  removeCompany: (id) =>
    set((s) => ({
      companies: s.companies.filter((c) => c.id !== id),
      currentCompany: s.currentCompany?.id === id ? null : s.currentCompany,
    })),
}))

export default useCompanyStore
