import { useSearchParams } from 'react-router-dom'
import { useEffect } from 'react'
import useTaskStore from '../../stores/useTaskStore.js'
import useLabelStore from '../../stores/useLabelStore.js'
import { TaskType, Priority, TASK_TYPE_LABELS, PRIORITY_LABELS } from '../../constants/enums.js'

export default function TaskFilters({ projectId, members = [] }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { filters, setFilters } = useTaskStore()
  const { labelsByProject } = useLabelStore()
  const labels = labelsByProject[projectId] ?? []

  useEffect(() => {
    setFilters({
      type: searchParams.get('type') || '',
      priority: searchParams.get('priority') || '',
      assigneeId: searchParams.get('assigneeId') || '',
      labelId: searchParams.get('labelId') || '',
      search: searchParams.get('search') || '',
    })
  }, [])

  const update = (key, value) => {
    const next = { ...filters, [key]: value }
    setFilters(next)
    const params = {}
    for (const [k, v] of Object.entries(next)) {
      if (v) params[k] = v
    }
    setSearchParams(params)
  }

  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <input
        type="text"
        placeholder="Buscar tareas..."
        value={filters.search}
        onChange={(e) => update('search', e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 w-48"
      />

      <select
        value={filters.type}
        onChange={(e) => update('type', e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
      >
        <option value="">Tipo</option>
        {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>

      <select
        value={filters.priority}
        onChange={(e) => update('priority', e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
      >
        <option value="">Prioridad</option>
        {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>

      {members.length > 0 && (
        <select
          value={filters.assigneeId}
          onChange={(e) => update('assigneeId', e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="">Asignado</option>
          {members.map((m) => (
            <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
          ))}
        </select>
      )}

      {labels.length > 0 && (
        <select
          value={filters.labelId}
          onChange={(e) => update('labelId', e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="">Label</option>
          {labels.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      )}

      {hasFilters && (
        <button
          onClick={() => {
            setFilters({ type: '', priority: '', assigneeId: '', labelId: '', search: '' })
            setSearchParams({})
          }}
          className="text-sm text-gray-400 hover:text-white transition-colors"
        >
          Limpiar
        </button>
      )}
    </div>
  )
}
