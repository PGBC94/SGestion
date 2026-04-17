import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getProjectTimeLogs } from '../api/timeLogs.api.js'

function formatDuration(minutes) {
  if (!minutes) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export default function TimePage() {
  const { id: projectId } = useParams()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    getProjectTimeLogs(projectId)
      .then(setLogs)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [projectId])

  const filtered = logs.filter((log) => {
    const date = new Date(log.startedAt)
    if (dateFrom && date < new Date(dateFrom)) return false
    if (dateTo && date > new Date(dateTo + 'T23:59:59')) return false
    return true
  })

  // Group totals by user
  const userTotals = filtered.reduce((acc, log) => {
    if (!log.durationMinutes) return acc
    const uid = log.user.id
    if (!acc[uid]) acc[uid] = { user: log.user, total: 0 }
    acc[uid].total += log.durationMinutes
    return acc
  }, {})

  const totalAllMinutes = filtered.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0)

  if (loading) {
    return <div className="text-gray-400 text-sm">Cargando registros de tiempo...</div>
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1">Registro de Tiempo</h2>
        <p className="text-gray-500 text-sm">Total: {formatDuration(totalAllMinutes)}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-400">Desde</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-400">Hasta</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => { setDateFrom(''); setDateTo('') }}
            className="text-sm text-gray-400 hover:text-white"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* User totals */}
      {Object.values(userTotals).length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">Totales por usuario</h3>
          <div className="flex flex-wrap gap-3">
            {Object.values(userTotals).map(({ user, total }) => (
              <div
                key={user.id}
                className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2"
              >
                <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                  {user.name?.[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm text-white">{user.name}</p>
                  <p className="text-xs text-indigo-400">{formatDuration(total)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Log table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-600">Sin registros de tiempo</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
                <th className="text-left py-3 px-4">Tarea</th>
                <th className="text-left py-3 px-4">Usuario</th>
                <th className="text-left py-3 px-4">Inicio</th>
                <th className="text-left py-3 px-4">Duración</th>
                <th className="text-left py-3 px-4">Resumen</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id} className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-white">{log.task?.title}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                        {log.user?.name?.[0]?.toUpperCase()}
                      </div>
                      <span className="text-gray-300">{log.user?.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-400">
                    {new Date(log.startedAt).toLocaleDateString('es', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3 px-4 text-gray-300 font-medium">
                    {formatDuration(log.durationMinutes)}
                    {!log.endedAt && (
                      <span className="ml-2 text-xs bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded-full">
                        activo
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-500">{log.summary ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
