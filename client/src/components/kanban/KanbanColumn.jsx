import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import TaskCard from './TaskCard.jsx'
import useTaskStore from '../../stores/useTaskStore.js'

const COLUMN_COLORS = {
  BACKLOG: 'border-gray-700',
  TODO: 'border-blue-500/30',
  IN_PROGRESS: 'border-yellow-500/30',
  IN_REVIEW: 'border-purple-500/30',
  DONE: 'border-green-500/30',
}

const COLUMN_HEADER_COLORS = {
  BACKLOG: 'text-gray-400',
  TODO: 'text-blue-400',
  IN_PROGRESS: 'text-yellow-400',
  IN_REVIEW: 'text-purple-400',
  DONE: 'text-green-400',
}

export default function KanbanColumn({ column, tasks, projectId }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.key })
  const createTask = useTaskStore((s) => s.createTask)

  const handleQuickCreate = async () => {
    const title = window.prompt('Título de la tarea:')
    if (title?.trim()) {
      await createTask(projectId, { title: title.trim(), status: column.key })
    }
  }

  return (
    <div className="flex flex-col w-72 flex-shrink-0">
      {/* Column header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold ${COLUMN_HEADER_COLORS[column.key]}`}>
            {column.label}
          </span>
          <span className="text-xs bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded-full">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={handleQuickCreate}
          className="text-gray-600 hover:text-gray-300 transition-colors text-lg leading-none"
          title="Nueva tarea"
        >
          +
        </button>
      </div>

      {/* Droppable area */}
      <div
        ref={setNodeRef}
        className={`flex-1 rounded-xl border p-2 min-h-24 transition-colors space-y-2 ${
          COLUMN_COLORS[column.key]
        } ${isOver ? 'bg-gray-800/60' : 'bg-gray-900/40'}`}
      >
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <div className="text-center py-8 text-gray-700 text-sm">
            Sin tareas
          </div>
        )}
      </div>
    </div>
  )
}
