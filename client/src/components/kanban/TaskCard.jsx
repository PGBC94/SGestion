import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import useTaskStore from '../../stores/useTaskStore.js'
import {
  TASK_TYPE_LABELS,
  TASK_TYPE_COLORS,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
} from '../../constants/enums.js'

function Avatar({ user }) {
  if (!user) return null
  return (
    <div
      title={user.name}
      className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
    >
      {user.avatar ? (
        <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
      ) : (
        user.name?.[0]?.toUpperCase()
      )}
    </div>
  )
}

export default function TaskCard({ task }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { task },
  })
  const setSelectedTask = useTaskStore((s) => s.setSelectedTask)

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  const checklistTotal = task._count?.checklist ?? 0
  const checklistDone = task.checklist?.filter((i) => i.completed).length ?? 0
  const hasBug = !!task.bug
  const labels = task.labels ?? []

  const handleClick = (e) => {
    // Don't open drawer when dragging
    if (!isDragging) {
      setSelectedTask(task.id)
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      className="bg-gray-800 border border-gray-700 rounded-lg p-3 cursor-pointer hover:border-gray-600 transition-colors group select-none"
    >
      {/* Type badge + Priority dot */}
      <div className="flex items-center justify-between mb-2">
        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${TASK_TYPE_COLORS[task.type]}`}>
          {TASK_TYPE_LABELS[task.type]}
        </span>
        <div className="flex items-center gap-1.5">
          <div
            className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[task.priority]}`}
            title={PRIORITY_LABELS[task.priority]}
          />
          {hasBug && (
            <span className="text-red-400 text-xs" title="Tiene bug">🐛</span>
          )}
        </div>
      </div>

      {/* Title */}
      <p className="text-sm text-white font-medium leading-snug mb-2 group-hover:text-indigo-300 transition-colors">
        {task.title}
      </p>

      {/* IN_REVIEW badge */}
      {task.status === 'IN_REVIEW' && (
        <span className="text-xs px-1.5 py-0.5 rounded text-purple-400 bg-purple-500/10 inline-block mb-2">
          En revisión
        </span>
      )}

      {/* Labels */}
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {labels.slice(0, 3).map(({ label }) => (
            <span
              key={label.id}
              className="text-xs px-1.5 py-0.5 rounded-full font-medium"
              style={{ backgroundColor: `${label.color}20`, color: label.color }}
            >
              {label.name}
            </span>
          ))}
          {labels.length > 3 && (
            <span className="text-xs text-gray-500">+{labels.length - 3}</span>
          )}
        </div>
      )}

      {/* Footer: checklist progress + assignee */}
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          {checklistTotal > 0 && (
            <span>{checklistDone}/{checklistTotal} ✓</span>
          )}
          {task.dueDate && (
            <span className={new Date(task.dueDate) < new Date() ? 'text-red-400' : ''}>
              {new Date(task.dueDate).toLocaleDateString('es', { day: '2-digit', month: 'short' })}
            </span>
          )}
        </div>
        <Avatar user={task.assignee} />
      </div>
    </div>
  )
}
