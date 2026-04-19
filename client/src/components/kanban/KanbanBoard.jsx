import { useEffect } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates, arrayMove } from '@dnd-kit/sortable'
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useTaskStore from '../../stores/useTaskStore.js'
import useLabelStore from '../../stores/useLabelStore.js'
import { KANBAN_COLUMNS } from '../../constants/enums.js'
import KanbanColumn from './KanbanColumn.jsx'
import TaskCard from './TaskCard.jsx'
import DodModal from '../task/DodModal.jsx'
import { updateTaskStatus, reorderTasks } from '../../api/tasks.api.js'
import * as dodApi from '../../api/dod.api.js'

export default function KanbanBoard({ projectId, columns, sprintId }) {
  const cols = columns ?? KANBAN_COLUMNS
  const { tasksByProject, fetchTasks, moveTask } = useTaskStore()
  const { fetchLabels } = useLabelStore()
  const [activeTask, setActiveTask] = useState(null)
  const [dodModalPayload, setDodModalPayload] = useState(null)
  const allTasks = tasksByProject[projectId] ?? []
  const tasks = sprintId ? allTasks.filter((t) => t.sprintId === sprintId) : allTasks

  const filters = useTaskStore(useShallow((s) => s.filters))

  useEffect(() => {
    fetchTasks(projectId)
    fetchLabels(projectId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, filters.type, filters.priority, filters.assigneeId, filters.labelId, filters.search])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const tasksByColumn = cols.reduce((acc, col) => {
    acc[col.key] = tasks
      .filter((t) => t.status === col.key)
      .sort((a, b) => a.order - b.order)
    return acc
  }, {})

  const handleDragStart = ({ active }) => {
    const task = tasks.find((t) => t.id === active.id)
    setActiveTask(task ?? null)
  }

  const handleDragEnd = async ({ active, over }) => {
    setActiveTask(null)
    if (!over) return

    const taskId = active.id
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    // Determine target column
    let targetStatus = over.id
    const overTask = tasks.find((t) => t.id === over.id)
    if (overTask) targetStatus = overTask.status

    const isValidStatus = cols.some((c) => c.key === targetStatus)
    if (!isValidStatus) return

    const sourceStatus = task.status
    const targetColumnTasks = tasksByColumn[targetStatus].filter((t) => t.id !== taskId)

    // Non-optimistic path for DONE: open DodModal instead of moving card
    if (targetStatus === 'DONE') {
      try {
        const dodItems = await dodApi.getDodForTask(taskId)
        setDodModalPayload({ taskId, task, dodItems })
      } catch {
        // If fetch fails, still open modal with empty items — server assertDodAcClear is the gate
        setDodModalPayload({ taskId, task, dodItems: [] })
      }
      return  // Do not proceed to optimistic update
    }

    // Optimistic update for non-DONE targets
    moveTask(taskId, targetStatus, projectId)

    try {
      // Update status if changed
      if (sourceStatus !== targetStatus) {
        await updateTaskStatus(taskId, targetStatus)
      }

      // Reorder tasks in target column
      const reorderUpdates = targetColumnTasks.map((t, i) => ({
        id: t.id,
        order: i,
        status: t.status,
      }))
      // Add the moved task at the end of target column
      const insertIndex = overTask
        ? targetColumnTasks.findIndex((t) => t.id === over.id)
        : targetColumnTasks.length
      reorderUpdates.splice(insertIndex >= 0 ? insertIndex : reorderUpdates.length, 0, {
        id: taskId,
        order: insertIndex >= 0 ? insertIndex : reorderUpdates.length,
        status: targetStatus,
      })

      await reorderTasks(
        reorderUpdates.map((u, i) => ({ id: u.id, order: i, status: u.status }))
      )
    } catch {
      // Revert optimistic update on error
      fetchTasks(projectId)
    }
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {cols.map((column) => (
            <KanbanColumn
              key={column.key}
              column={column}
              tasks={tasksByColumn[column.key]}
              projectId={projectId}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? <TaskCard task={activeTask} /> : null}
        </DragOverlay>
      </DndContext>

      {dodModalPayload && (
        <DodModal
          task={dodModalPayload.task}
          dodItems={dodModalPayload.dodItems}
          onClose={() => setDodModalPayload(null)}
          onSuccess={() => {
            setDodModalPayload(null)
            fetchTasks(projectId)
          }}
        />
      )}
    </>
  )
}
