import { useState } from 'react'
import useSprintStore from '../../stores/useSprintStore.js'
import * as sprintsApi from '../../api/sprints.api.js'
import { SprintStatus, SPRINT_STATUS_LABELS } from '../../constants/enums.js'

// Status badge colors per UI-SPEC
const STATUS_BADGE = {
  [SprintStatus.PLANNING]: 'text-yellow-400 bg-yellow-500/10',
  [SprintStatus.ACTIVE]: 'text-green-400 bg-green-500/10',
  [SprintStatus.COMPLETED]: 'text-gray-400 bg-gray-800',
}

export default function SprintHeader({ sprint, projectId, isScrumMaster }) {
  const setActiveSprint = useSprintStore((s) => s.setActiveSprint)
  const fetchSprints = useSprintStore((s) => s.fetchSprints)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showConfirm, setShowConfirm] = useState(false)

  const handleStartSprint = async () => {
    setLoading(true)
    setError(null)
    try {
      const updated = await sprintsApi.startSprint(sprint.id)
      setActiveSprint(updated)
      await fetchSprints(projectId)
    } catch (err) {
      setError(err.response?.data?.error ?? 'No se pudo iniciar el sprint. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const handleCompleteSprint = async () => {
    setLoading(true)
    setError(null)
    setShowConfirm(false)
    try {
      await sprintsApi.completeSprint(sprint.id)
      setActiveSprint(null)
      await fetchSprints(projectId)
    } catch (err) {
      setError(err.response?.data?.error ?? 'No se pudo completar el sprint. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—'

  return (
    <div className="mb-4 px-1">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-white">{sprint.name}</h2>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-normal ${STATUS_BADGE[sprint.status] ?? 'text-gray-400 bg-gray-800'}`}
            >
              {SPRINT_STATUS_LABELS[sprint.status] ?? sprint.status}
            </span>
          </div>
          {sprint.goal && (
            <p className="text-sm text-gray-400 mt-0.5">{sprint.goal}</p>
          )}
          <p className="text-xs text-gray-600 mt-0.5">
            {formatDate(sprint.startDate)} — {formatDate(sprint.endDate)}
          </p>
        </div>

        {isScrumMaster && (
          <div className="flex items-center gap-2">
            {sprint.status === SprintStatus.PLANNING && (
              <button
                onClick={handleStartSprint}
                disabled={loading}
                aria-label="Iniciar Sprint"
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg min-h-[44px]"
              >
                {loading ? 'Iniciando...' : 'Iniciar Sprint'}
              </button>
            )}
            {sprint.status === SprintStatus.ACTIVE && !showConfirm && (
              <button
                onClick={() => setShowConfirm(true)}
                disabled={loading}
                aria-label="Completar Sprint"
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg min-h-[44px]"
              >
                Completar Sprint
              </button>
            )}
            {sprint.status === SprintStatus.ACTIVE && showConfirm && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">
                  ¿Completar el sprint? Las tareas sin terminar volverán al backlog.
                </span>
                <button
                  onClick={handleCompleteSprint}
                  disabled={loading}
                  aria-label="Confirmar completar sprint"
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs px-3 py-1.5 rounded-lg"
                >
                  {loading ? 'Completando...' : 'Confirmar'}
                </button>
                <button
                  onClick={() => setShowConfirm(false)}
                  className="text-gray-400 hover:text-white text-xs px-2 py-1.5"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {error && (
        <p className="text-sm text-red-400 mt-1">Error: {error}</p>
      )}
    </div>
  )
}
