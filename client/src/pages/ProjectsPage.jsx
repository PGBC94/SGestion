import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProjects, createProject } from '../api/projects.api.js'
import { getCompanies, listProjects as listCompanyProjects } from '../api/companies.api.js'
import useProjectStore from '../stores/useProjectStore.js'
import useCompanyStore from '../stores/useCompanyStore.js'

const COLOR_OPTIONS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#3b82f6', '#06b6d4',
]

export default function ProjectsPage() {
  const { projects, setProjects, addProject } = useProjectStore()
  const { companies, currentCompany, setCompanies, setCurrentCompany } = useCompanyStore()
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', color: '#6366f1' })
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  // Load companies on mount
  useEffect(() => {
    getCompanies().then(setCompanies).catch(() => {})
  }, [])

  // Load projects — scoped to currentCompany if one is selected
  useEffect(() => {
    setLoading(true)
    const fetch = currentCompany
      ? listCompanyProjects(currentCompany.id)
      : getProjects()
    fetch
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [currentCompany, setProjects])

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    setError('')
    try {
      const project = await createProject(form)
      addProject(project)
      setShowModal(false)
      setForm({ name: '', description: '', color: '#6366f1' })
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear proyecto.')
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400">Cargando proyectos...</div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Proyectos</h1>
          <p className="text-gray-400 text-sm mt-1">{projects.length} proyecto{projects.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          + Nuevo proyecto
        </button>
      </div>

      {companies.length > 0 && (
        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Empresa</label>
          <select
            value={currentCompany?.id ?? ''}
            onChange={(e) => {
              const selected = companies.find((c) => c.id === e.target.value) ?? null
              setCurrentCompany(selected)
            }}
            className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
          >
            <option value="">Todos mis proyectos</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          <p className="text-lg">No tienes proyectos todavía.</p>
          <button
            onClick={() => setShowModal(true)}
            className="mt-4 text-indigo-400 hover:text-indigo-300"
          >
            Crear tu primer proyecto →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Link
              key={project.id}
              to={`/projects/${project.id}/board`}
              className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors group"
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-lg flex-shrink-0 mt-0.5"
                  style={{ backgroundColor: project.color }}
                />
                <div className="min-w-0">
                  <h3 className="text-white font-medium group-hover:text-indigo-400 transition-colors truncate">
                    {project.name}
                  </h3>
                  {project.description && (
                    <p className="text-gray-500 text-sm mt-1 line-clamp-2">{project.description}</p>
                  )}
                  <span
                    className={`inline-block mt-2 text-xs px-2 py-0.5 rounded-full ${
                      project.status === 'ACTIVE'
                        ? 'bg-green-500/10 text-green-400'
                        : 'bg-gray-700 text-gray-400'
                    }`}
                  >
                    {project.status === 'ACTIVE' ? 'Activo' : project.status}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold text-white mb-5">Nuevo proyecto</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm text-gray-300 mb-1.5">Nombre *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                  placeholder="Mi proyecto"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1.5">Descripción</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 resize-none"
                  rows={3}
                  placeholder="Descripción opcional..."
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-2">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm({ ...form, color: c })}
                      className={`w-7 h-7 rounded-full transition-transform ${form.color === c ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-gray-900' : 'hover:scale-110'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setError('') }}
                  className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                >
                  {creating ? 'Creando...' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
