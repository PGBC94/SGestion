import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import useBacklogStore from '../stores/useBacklogStore.js'
import useSprintStore from '../stores/useSprintStore.js'
import useAuthStore from '../stores/useAuthStore.js'
import useProjectStore from '../stores/useProjectStore.js'
import * as backlogApi from '../api/backlog.api.js'
import { ScrumRole, PRIORITY_COLORS, TASK_TYPE_LABELS, TASK_TYPE_COLORS } from '../constants/enums.js'

function BacklogTaskRow({ task, canEdit, sprints, onMoveToSprint }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }

  const [showSprintPicker, setShowSprintPicker] = useState(false)
  const [moving, setMoving] = useState(false)

  const planningSprints = sprints.filter((s) => s.status === 'PLANNING')
  const activeSprint = sprints.find((s) => s.status === 'ACTIVE')
  const availableSprints = planningSprints.length > 0 ? planningSprints : activeSprint ? [activeSprint] : []

  const handleAddToSprint = async (sprintId) => {
    setMoving(true)
    setShowSprintPicker(false)
    try {
      await onMoveToSprint(task.id, sprintId)
    } catch {
      /* error handled by parent */
    } finally {
      setMoving(false)
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 px-3 py-2.5 bg-gray-900 border border-gray-800 rounded-lg mb-1 hover:border-gray-700 transition-colors group"
    >
      {/* Drag handle — only visible on hover, only active for PO */}
      {canEdit ? (
        <div
          {...attributes}
          {...listeners}
          className="text-gray-700 group-hover:text-gray-500 cursor-grab select-none flex-shrink-0"
          aria-roledescription="sortable"
        >
          ⠿
        </div>
      ) : (
        <div className="w-4 flex-shrink-0" />
      )}
      {/* Priority dot */}
      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_COLORS[task.priority] ?? 'bg-gray-400'}`} />
      {/* Type badge */}
      <span className={`text-xs px-1.5 py-0.5 rounded font-normal flex-shrink-0 ${TASK_TYPE_COLORS[task.type] ?? 'bg-gray-100 text-gray-700'}`}>
        {TASK_TYPE_LABELS[task.type] ?? task.type}
      </span>
      {/* Title */}
      <span className="flex-1 text-sm text-white truncate">{task.title}</span>
      {/* Story points */}
      {task.storyPoints != null && (
        <span className="text-xs bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded-full flex-shrink-0">
          {task.storyPoints} SP
        </span>
      )}
      {/* Assignee avatar */}
      {task.assignee && (
        <div
          className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white flex-shrink-0"
          title={task.assignee.name}
        >
          {task.assignee.name?.charAt(0)?.toUpperCase()}
        </div>
      )}
      {/* Add to sprint — PO only */}
      {canEdit && (
        <div className="relative flex-shrink-0">
          {availableSprints.length === 0 ? (
            <button
              disabled
              title="No hay sprint disponible"
              className="text-xs text-gray-600 px-2 py-1 rounded opacity-50 cursor-not-allowed"
            >
              Agregar
            </button>
          ) : availableSprints.length === 1 ? (
            <button
              onClick={() => handleAddToSprint(availableSprints[0].id)}
              disabled={moving}
              className="text-xs bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-2 py-1 rounded"
            >
              {moving ? '...' : 'Agregar al sprint'}
            </button>
          ) : (
            <>
              <button
                onClick={() => setShowSprintPicker((v) => !v)}
                className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded"
              >
                Agregar al sprint ▾
              </button>
              {showSprintPicker && (
                <div className="absolute right-0 top-full mt-1 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-10 min-w-[160px]">
                  {availableSprints.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleAddToSprint(s.id)}
                      className="block w-full text-left px-3 py-2 text-xs text-white hover:bg-gray-700"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default function BacklogPage() {
  const { id: projectId } = useParams()
  const { tasksByProject, fetchBacklog, reorderTasks, removeTask } = useBacklogStore()
  const { sprintsByProject, fetchSprints } = useSprintStore()
  const user = useAuthStore((s) => s.user)
  const currentProject = useProjectStore((s) => s.currentProject)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!projectId) return
    setLoading(true)
    Promise.all([fetchBacklog(projectId), fetchSprints(projectId)])
      .catch(() => setError('Error al cargar el backlog.'))
      .finally(() => setLoading(false))
  }, [projectId, fetchBacklog, fetchSprints])

  const tasks = tasksByProject[projectId] ?? []
  const sprints = sprintsByProject[projectId] ?? []

  const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
  const isPO = currentMember?.scrumRole === ScrumRole.PRODUCT_OWNER

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = tasks.findIndex((t) => t.id === active.id)
    const newIndex = tasks.findIndex((t) => t.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const reordered = arrayMove(tasks, oldIndex, newIndex)
    reorderTasks(projectId, reordered)
  }

  const handleMoveToSprint = async (taskId, sprintId) => {
    try {
      await backlogApi.moveToSprint(projectId, taskId, sprintId)
      removeTask(projectId, taskId)
    } catch {
      // On error, re-fetch to restore state
      fetchBacklog(projectId)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500 text-sm">Cargando backlog...</div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1">Backlog</h2>
        <p className="text-gray-500 text-sm">
          {tasks.length} {tasks.length === 1 ? 'tarea' : 'tareas'} sin sprint asignado
        </p>
      </div>

      {error && (
        <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded text-sm text-red-400">
          {error}
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 text-base mb-1">El backlog está vacío</p>
          <p className="text-gray-600 text-sm">Las tareas sin sprint asignado aparecerán aquí.</p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            <div>
              {tasks.map((task) => (
                <BacklogTaskRow
                  key={task.id}
                  task={task}
                  canEdit={isPO}
                  sprints={sprints}
                  onMoveToSprint={handleMoveToSprint}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )
}
