import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getTasks } from '../api/tasks.api.js'
import TaskDetail from '../components/kanban/TaskDetail.jsx'
import useTaskStore from '../stores/useTaskStore.js'
import { Priority, BugStatus, PRIORITY_LABELS, BUG_STATUS_LABELS, PRIORITY_COLORS } from '../constants/enums.js'

export default function BugsPage() {
  const { id: projectId } = useParams()
  const { setSelectedTask } = useTaskStore()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ severity: '', bugStatus: '' })

  useEffect(() => {
    getTasks(projectId)
      .then((all) => setTasks(all.filter((t) => t.bug)))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [projectId])

  const filtered = tasks.filter((t) => {
    if (filters.severity && t.bug?.severity !== filters.severity) return false
    if (filters.bugStatus && t.bug?.status !== filters.bugStatus) return false
    return true
  })

  if (loading) {
    return <div className="text-gray-400 text-sm">Cargando bugs...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1">Bugs</h2>
        <p className="text-gray-500 text-sm">{filtered.length} bug{filtered.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <select
          value={filters.severity}
          onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
        >
          <option value="">Severidad</option>
          {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>

        <select
          value={filters.bugStatus}
          onChange={(e) => setFilters({ ...filters, bugStatus: e.target.value })}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
        >
          <option value="">Estado</option>
          {Object.entries(BUG_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>

        {(filters.severity || filters.bugStatus) && (
          <button
            onClick={() => setFilters({ severity: '', bugStatus: '' })}
            className="text-sm text-gray-400 hover:text-white"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-600">
          Sin bugs reportados
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
                <th className="text-left py-3 px-4">Tarea</th>
                <th className="text-left py-3 px-4">Severidad</th>
                <th className="text-left py-3 px-4">Estado</th>
                <th className="text-left py-3 px-4">Asignado</th>
                <th className="text-left py-3 px-4">Prioridad</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => (
                <tr
                  key={task.id}
                  onClick={() => setSelectedTask(task.id)}
                  className="border-b border-gray-800/50 hover:bg-gray-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 text-white font-medium">{task.title}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[task.bug.severity]}`} />
                      <span className="text-gray-300">{PRIORITY_LABELS[task.bug.severity]}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      task.bug.status === BugStatus.FIXED || task.bug.status === BugStatus.CLOSED
                        ? 'bg-green-500/10 text-green-400'
                        : task.bug.status === BugStatus.IN_PROGRESS
                        ? 'bg-yellow-500/10 text-yellow-400'
                        : 'bg-red-500/10 text-red-400'
                    }`}>
                      {BUG_STATUS_LABELS[task.bug.status]}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-400">
                    {task.assignee?.name ?? '—'}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[task.priority]}`} />
                      <span className="text-gray-400">{PRIORITY_LABELS[task.priority]}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TaskDetail />
    </div>
  )
}
