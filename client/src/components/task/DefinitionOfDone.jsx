import * as dodApi from '../../api/dod.api.js'

export default function DefinitionOfDone({ taskId, items = [], onRefresh, currentMember }) {
  const total = items.length
  const done = items.filter((i) => i.completed).length
  const progress = total > 0 ? (done / total) * 100 : 0

  const handleToggle = async (item) => {
    await dodApi.toggleCompletion(taskId, item.dodItemId, { completed: !item.completed })
    onRefresh()
  }

  if (items.length === 0) {
    return (
      <p className="text-gray-500 text-sm text-center py-8">
        No hay ítems de DoD para este sprint.
      </p>
    )
  }

  return (
    <div>
      {/* Progress summary */}
      <p className="text-xs text-gray-500 mb-3">
        {done} de {total} ítems completados
      </p>

      {/* Progress bar */}
      <div className="mb-3 h-1.5 bg-gray-700 rounded-full overflow-hidden">
        <div
          className="bg-green-500 transition-all h-full rounded-full"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Items list */}
      <div className="space-y-1.5">
        {items.map((item) => (
          <div key={item.dodItemId} className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={item.completed}
              onChange={() => handleToggle(item)}
              className={`cursor-pointer ${item.completed ? 'accent-green-500' : 'accent-indigo-500'}`}
            />
            <span className={`text-sm ${item.completed ? 'text-green-400' : 'text-gray-300'}`}>
              {item.dodItem.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
