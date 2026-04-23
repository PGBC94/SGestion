import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import useSprintStore from '../stores/useSprintStore.js'
import useProjectStore from '../stores/useProjectStore.js'
import useAuthStore from '../stores/useAuthStore.js'
import KanbanBoard from '../components/kanban/KanbanBoard.jsx'
import TaskDetail from '../components/kanban/TaskDetail.jsx'
import TaskFilters from '../components/kanban/TaskFilters.jsx'
import SprintHeader from '../components/sprint/SprintHeader.jsx'
import { SPRINT_KANBAN_COLUMNS, ScrumRole } from '../constants/enums.js'

export default function SprintPage() {
  const { id: projectId } = useParams()
  const activeSprint = useSprintStore((s) => s.activeSprint)
  const sprintsByProject = useSprintStore((s) => s.sprintsByProject)
  const fetchSprints = useSprintStore((s) => s.fetchSprints)
  const createSprint = useSprintStore((s) => s.createSprint)
  const user = useAuthStore((s) => s.user)
  const currentProject = useProjectStore((s) => s.currentProject)
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createForm, setCreateForm] = useState({ name: '', goal: '', startDate: '', endDate: '' })
  const [createError, setCreateError] = useState(null)
  const [creating, setCreating] = useState(false)

  // Determine scrum role for current user from project members
  const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
  const isScrumMaster = currentMember?.scrumRole === ScrumRole.SCRUM_MASTER
  const isScrumMasterOrPO =
    currentMember?.scrumRole === ScrumRole.SCRUM_MASTER ||
    currentMember?.scrumRole === ScrumRole.PRODUCT_OWNER

  // Derive planning sprint — shown after creation while status is still PLANNING
  const allSprints = sprintsByProject[projectId] ?? []
  const planningSprint = allSprints.find((s) => s.status === 'PLANNING') ?? null

  useEffect(() => {
    if (!projectId) return
    fetchSprints(projectId).finally(() => setLoading(false))
  }, [projectId, fetchSprints])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        Cargando sprint...
      </div>
    )
  }

  const handleCreateSprint = async (e) => {
    e.preventDefault()
    setCreating(true)
    setCreateError(null)
    try {
      await createSprint(projectId, {
        name: createForm.name,
        goal: createForm.goal || undefined,
        startDate: createForm.startDate ? new Date(createForm.startDate).toISOString() : undefined,
        endDate: createForm.endDate ? new Date(createForm.endDate).toISOString() : undefined,
      })
      setShowCreateModal(false)
      setCreateForm({ name: '', goal: '', startDate: '', endDate: '' })
    } catch (err) {
      setCreateError(err.response?.data?.error ?? 'No se pudo crear el sprint.')
    } finally {
      setCreating(false)
    }
  }

  // Sprint create modal — shared across empty state and planning state
  const createModal = showCreateModal && (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <form
        onSubmit={handleCreateSprint}
        className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-[480px]"
      >
        <h3 className="text-lg font-bold text-white mb-4">Crear Sprint</h3>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Nombre *</label>
            <input
              type="text"
              required
              value={createForm.name}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 focus:border-indigo-500 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Objetivo</label>
            <textarea
              rows={3}
              value={createForm.goal}
              onChange={(e) => setCreateForm((f) => ({ ...f, goal: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 focus:border-indigo-500 rounded px-3 py-1.5 text-sm text-white focus:outline-none resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Fecha inicio *</label>
              <input
                type="date"
                required
                value={createForm.startDate}
                onChange={(e) => setCreateForm((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full bg-gray-800 border border-gray-700 focus:border-indigo-500 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Fecha fin *</label>
              <input
                type="date"
                required
                value={createForm.endDate}
                onChange={(e) => setCreateForm((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full bg-gray-800 border border-gray-700 focus:border-indigo-500 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button
            type="button"
            onClick={() => { setShowCreateModal(false); setCreateError(null) }}
            className="text-sm text-gray-400 hover:text-white px-3 py-1.5"
          >
            Descartar sprint
          </button>
          <button
            type="submit"
            disabled={creating}
            className="text-sm bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-lg"
          >
            {creating ? 'Creando...' : 'Crear Sprint'}
          </button>
        </div>
        {createError && <p className="text-xs text-red-400 mt-2">{createError}</p>}
      </form>
    </div>
  )

  // Planning sprint exists but not yet started — show header with "Iniciar Sprint" + empty board hint
  if (!activeSprint && planningSprint) {
    return (
      <div className="h-full flex flex-col p-6">
        <SprintHeader sprint={planningSprint} projectId={projectId} isScrumMaster={isScrumMaster} />
        <div className="flex flex-col items-center justify-center flex-1 text-center">
          <p className="text-gray-400 text-sm mb-1">Sprint en planificación.</p>
          <p className="text-gray-600 text-sm">
            Agrega tareas desde el Backlog y luego inicia el sprint.
          </p>
        </div>
        {createModal}
      </div>
    )
  }

  // No sprints at all — empty state
  if (!activeSprint) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        {isScrumMasterOrPO ? (
          <>
            <h2 className="text-xl font-bold text-white mb-2">No hay sprint activo</h2>
            <p className="text-gray-400 text-sm mb-6">
              Crea un sprint para comenzar a planificar las tareas del equipo.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm px-4 py-2 rounded-lg"
              aria-label="Crear Sprint"
            >
              Crear Sprint
            </button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold text-white mb-2">Sin sprint activo</h2>
            <p className="text-gray-400 text-sm">
              El Scrum Master debe iniciar un sprint para que puedas ver las tareas.
            </p>
          </>
        )}
        {createModal}
      </div>
    )
  }

  // Active sprint view
  return (
    <div className="h-full flex flex-col">
      <SprintHeader sprint={activeSprint} projectId={projectId} isScrumMaster={isScrumMaster} />
      <TaskFilters
        projectId={projectId}
        members={currentProject?.members ?? []}
      />
      <div className="flex-1 overflow-hidden">
        <KanbanBoard projectId={projectId} columns={SPRINT_KANBAN_COLUMNS} sprintId={activeSprint.id} />
      </div>
      <TaskDetail />
    </div>
  )
}
