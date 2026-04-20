import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import useCostStore from '../stores/useCostStore.js'
import useSprintStore from '../stores/useSprintStore.js'

function formatCurrency(amount, currency = 'USD') {
  if (amount == null || amount === 0) return '—'
  return new Intl.NumberFormat('es', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatHours(hours) {
  if (!hours) return '—'
  return `${parseFloat(hours).toFixed(1)}h`
}

export default function CostPage() {
  const { id: projectId } = useParams()
  const fetchBreakdown = useCostStore((s) => s.fetchBreakdown)
  const breakdownByProject = useCostStore((s) => s.breakdownByProject)
  const loading = useCostStore((s) => s.loading)
  const activeSprint = useSprintStore((s) => s.activeSprint)
  const fetchSprints = useSprintStore((s) => s.fetchSprints)
  const sprintsByProject = useSprintStore((s) => s.sprintsByProject)
  const [selectedSprintId, setSelectedSprintId] = useState(null)
  const [error, setError] = useState(null)

  const breakdown = breakdownByProject[projectId] ?? []
  const hasCostData = breakdown.length > 0 && 'estimatedCost' in breakdown[0]

  // Sprint list for selector: only ACTIVE and COMPLETED (exclude PLANNING)
  const allSprints = sprintsByProject[projectId] ?? []
  const selectableSprints = allSprints.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'COMPLETED'
  )

  // Subtitle text based on selected sprint
  const selectedSprint = selectableSprints.find((s) => s.id === selectedSprintId)
  const subtitleText = selectedSprint
    ? `Sprint activo: ${selectedSprint.name}`
    : selectedSprintId
    ? `Sprint: ${selectedSprintId}`
    : 'Todos los sprints'

  useEffect(() => {
    fetchSprints(projectId)
  }, [projectId, fetchSprints])

  // Default to active sprint once it loads
  useEffect(() => {
    if (activeSprint && !selectedSprintId) {
      setSelectedSprintId(activeSprint.id)
    }
  }, [activeSprint, selectedSprintId])

  // Fetch cost breakdown whenever project or sprint selection changes
  useEffect(() => {
    setError(null)
    fetchBreakdown(projectId, selectedSprintId).catch(() => {
      setError(true)
    })
  }, [projectId, selectedSprintId, fetchBreakdown])

  // KPI totals
  const totalEstimatedCost = breakdown.reduce((sum, d) => sum + (d.estimatedCost ?? 0), 0)
  const totalActualCost = breakdown.reduce((sum, d) => sum + (d.actualCost ?? 0), 0)
  const totalEstimatedHours = breakdown.reduce((sum, d) => sum + (d.estimatedHours ?? 0), 0)
  const totalActualHours = breakdown.reduce((sum, d) => sum + (d.actualHours ?? 0), 0)

  // Currency for KPI cards (use first item's currency or default USD)
  const kpiCurrency = breakdown[0]?.currency ?? 'USD'

  if (loading) {
    return <div className="text-gray-400 text-sm">Cargando costos...</div>
  }

  return (
    <div>
      {/* Page header */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1">Costo del Proyecto</h2>
        <p className="text-sm text-gray-500">{subtitleText}</p>
      </div>

      {/* Sprint selector */}
      <div className="flex flex-wrap gap-3 mb-6">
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

      {/* Error state */}
      {error && (
        <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded text-sm text-red-400">
          No se pudo cargar el desglose de costos. Intenta recargar la página.
        </div>
      )}

      {/* KPI summary cards — only when server returned cost fields (SM/PO) */}
      {hasCostData && (
        <div className="flex gap-4 mb-6">
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Costo Estimado Total</p>
            <p className="text-xl font-bold text-white">
              {totalEstimatedCost === 0
                ? '—'
                : new Intl.NumberFormat('es', {
                    style: 'currency',
                    currency: kpiCurrency,
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }).format(totalEstimatedCost)}
            </p>
          </div>
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Costo Real Total</p>
            <p className="text-xl font-bold text-white">
              {totalActualCost === 0
                ? '—'
                : new Intl.NumberFormat('es', {
                    style: 'currency',
                    currency: kpiCurrency,
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }).format(totalActualCost)}
            </p>
          </div>
          <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Horas Estimadas</p>
            <p className="text-xl font-bold text-white">{formatHours(totalEstimatedHours)}</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {breakdown.length === 0 && !loading && !error && (
        <div className="text-center py-16">
          <p className="text-gray-500 text-base mb-1">Sin datos de costo</p>
          <p className="text-gray-600 text-sm">
            Registra horas en las tareas del sprint para ver el desglose.
          </p>
        </div>
      )}

      {/* Cost breakdown table */}
      {breakdown.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Desarrollador
                </th>
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Horas Estimadas
                </th>
                <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                  Horas Reales
                </th>
                {hasCostData && (
                  <>
                    <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                      Tarifa/Hora
                    </th>
                    <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                      Costo Estimado
                    </th>
                    <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
                      Costo Real
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {breakdown.map((item) => {
                const actualCostColor = hasCostData
                  ? item.actualCost > item.estimatedCost
                    ? 'text-red-400'
                    : item.actualCost < item.estimatedCost && item.actualCost > 0
                    ? 'text-emerald-400'
                    : 'text-white'
                  : 'text-white'

                return (
                  <tr
                    key={item.developerId}
                    className="border-b border-gray-800/50 hover:bg-gray-900/50"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
                          {item.name?.[0]?.toUpperCase()}
                        </div>
                        <span className="text-white">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-white">{formatHours(item.estimatedHours)}</td>
                    <td className="py-3 px-4 text-white">{formatHours(item.actualHours)}</td>
                    {hasCostData && (
                      <>
                        <td className="py-3 px-4 text-white">
                          {item.hourlyRate === 0 ? (
                            <span className="text-gray-600 italic">Sin tarifa</span>
                          ) : (
                            formatCurrency(item.hourlyRate, item.currency)
                          )}
                        </td>
                        <td className="py-3 px-4 text-white">
                          {formatCurrency(item.estimatedCost, item.currency)}
                        </td>
                        <td className={`py-3 px-4 ${actualCostColor}`}>
                          {formatCurrency(item.actualCost, item.currency)}
                        </td>
                      </>
                    )}
                  </tr>
                )
              })}

              {/* Totals row */}
              <tr className="border-t border-gray-700 font-bold text-white">
                <td className="py-3 px-4">Total</td>
                <td className="py-3 px-4">{formatHours(totalEstimatedHours)}</td>
                <td className="py-3 px-4">{formatHours(totalActualHours)}</td>
                {hasCostData && (
                  <>
                    <td className="py-3 px-4">—</td>
                    <td className="py-3 px-4">
                      {formatCurrency(totalEstimatedCost, kpiCurrency)}
                    </td>
                    <td className="py-3 px-4">
                      {formatCurrency(totalActualCost, kpiCurrency)}
                    </td>
                  </>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
