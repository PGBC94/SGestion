import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts'
import useAnalyticsStore from '../stores/useAnalyticsStore.js'
import useSprintStore from '../stores/useSprintStore.js'

function formatVelocity(value) {
  if (value == null) return '—'
  return `${value} pts`
}

function formatRate(rate, denominator) {
  // denominator === 0 means the metric is undefined (not zero effort) → show dash
  if (denominator === 0) return '—'
  if (rate == null) return '—'
  return `${(rate * 100).toFixed(1)}%`
}

export default function AnalyticsPage() {
  const { id: projectId } = useParams()
  const { analyticsByProject, loading, fetchAnalytics } = useAnalyticsStore()
  const { sprintsByProject, activeSprint } = useSprintStore()
  const [selectedSprintId, setSelectedSprintId] = useState(null)
  const [error, setError] = useState(false)

  const rows = analyticsByProject[projectId] ?? []
  const allSprints = sprintsByProject[projectId] ?? []
  const selectableSprints = allSprints.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'COMPLETED',
  )
  const selectedSprint = selectableSprints.find((s) => s.id === selectedSprintId)

  // Default to active sprint
  useEffect(() => {
    if (activeSprint && !selectedSprintId) setSelectedSprintId(activeSprint.id)
  }, [activeSprint, selectedSprintId])

  // Fetch on sprint change (D-07: on page load only, no auto-refresh)
  useEffect(() => {
    setError(false)
    fetchAnalytics(projectId, selectedSprintId).catch(() => setError(true))
  }, [projectId, selectedSprintId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Page subtitle
  const subtitle = !selectedSprint
    ? 'Todos los sprints'
    : selectedSprint.status === 'ACTIVE'
      ? `Sprint activo: ${selectedSprint.name}`
      : `Sprint: ${selectedSprint.name}`

  // KPI computations (from rows — empty array produces null)
  const totalVelocity = rows.reduce((sum, r) => sum + (r.velocity ?? 0), 0)
  const avgCommitment =
    rows.length === 0
      ? null
      : rows.reduce((sum, r) => sum + (r.commitmentRate ?? 0), 0) / rows.length
  const avgQuality =
    rows.length === 0
      ? null
      : rows.reduce((sum, r) => sum + (r.qualityRate ?? 0), 0) / rows.length

  // Chart data (D-02: first name only for X-axis label)
  const chartData = rows.map((r) => ({
    name: (r.name ?? r.userId ?? '?').split(' ')[0].substring(0, 12),
    committed: r.committed ?? 0,
    completed: r.velocity ?? 0,
  }))

  const hasData = rows.length > 0

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-gray-400 text-sm">Cargando analíticas...</div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Page header */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1">Analíticas del Proyecto</h2>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>

      {/* Sprint selector */}
      <div className="flex items-center gap-3 mb-6">
        <span className="text-sm text-gray-400">Sprint:</span>
        <select
          value={selectedSprintId ?? ''}
          onChange={(e) => setSelectedSprintId(e.target.value || null)}
          className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
        >
          <option value="">Todos los sprints</option>
          {selectableSprints.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} {s.status === 'ACTIVE' ? '(activo)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded text-sm text-red-400">
          No se pudo cargar las analíticas. Intenta recargar la página.
        </div>
      )}

      {/* Empty state */}
      {!hasData && !error && (
        <div className="py-16 text-center">
          <p className="text-white font-medium mb-1">Sin datos de analítica</p>
          <p className="text-sm text-gray-500">
            Selecciona un sprint con tareas asignadas para ver el desglose.
          </p>
        </div>
      )}

      {/* KPI cards */}
      {hasData && (
        <div className="flex gap-4 mb-6">
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Velocidad Total</p>
            <p className="text-xl font-bold text-white">{totalVelocity} pts</p>
          </div>
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Compromiso Promedio</p>
            <p className="text-xl font-bold text-white">
              {avgCommitment == null ? '—' : `${(avgCommitment * 100).toFixed(1)}%`}
            </p>
          </div>
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Calidad Promedio</p>
            <p className="text-xl font-bold text-white">
              {avgQuality == null ? '—' : `${(avgQuality * 100).toFixed(1)}%`}
            </p>
          </div>
        </div>
      )}

      {/* Developer table */}
      {hasData && (
        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Desarrollador
                </th>
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Velocidad
                </th>
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Compromiso
                </th>
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Calidad
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId} className="border-b border-gray-800/50 hover:bg-gray-900/50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
                        {(row.name ?? row.userId ?? '?')[0]?.toUpperCase()}
                      </div>
                      <span className="text-white">{row.name ?? row.userId}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-white">{formatVelocity(row.velocity)}</td>
                  <td className="py-3 px-4 text-white">
                    {formatRate(row.commitmentRate, row.committed ?? 0)}
                  </td>
                  <td className="py-3 px-4 text-white">
                    {row.qualityRate == null || row.reviewedCount === 0
                      ? '—'
                      : `${(row.qualityRate * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
              {/* Totals row */}
              <tr className="border-t border-gray-700 font-bold text-white">
                <td className="py-3 px-4">Total</td>
                <td className="py-3 px-4">{totalVelocity} pts</td>
                <td className="py-3 px-4">
                  {avgCommitment == null ? '—' : `${(avgCommitment * 100).toFixed(1)}%`}
                </td>
                <td className="py-3 px-4">
                  {avgQuality == null ? '—' : `${(avgQuality * 100).toFixed(1)}%`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Bar chart */}
      {hasData && (
        <div>
          <h3 className="text-sm font-semibold text-gray-400 mb-4">
            Comprometido vs. Completado por Desarrollador
          </h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis
                  tick={{ fill: '#9ca3af', fontSize: 12 }}
                  label={{
                    value: 'Pts',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#6b7280',
                    fontSize: 12,
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111827',
                    border: '1px solid #374151',
                    color: '#fff',
                    fontSize: '14px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '14px', color: '#9ca3af' }} />
                <Bar dataKey="committed" name="Comprometido" fill="#6366f1" radius={[2, 2, 0, 0]} />
                <Bar dataKey="completed" name="Completado" fill="#10b981" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  )
}
