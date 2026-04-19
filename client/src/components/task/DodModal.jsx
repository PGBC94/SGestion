import { useState } from 'react'
import * as dodApi from '../../api/dod.api.js'
import * as tasksApi from '../../api/tasks.api.js'

export default function DodModal({ task, dodItems, onClose, onSuccess }) {
  const [items, setItems] = useState(dodItems ?? [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const allComplete = items.every((i) => i.completed)
  const done = items.filter((i) => i.completed).length
  const total = items.length

  const handleToggle = (item) => {
    // Optimistic local update for inline responsiveness inside modal
    setItems((prev) =>
      prev.map((i) =>
        i.dodItemId === item.dodItemId ? { ...i, completed: !i.completed } : i
      )
    )
    // Fire-and-forget — errors non-critical for pre-submission ticking
    dodApi.toggleCompletion(task.id, item.dodItemId, { completed: !item.completed }).catch(() => {})
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)
    try {
      await tasksApi.updateTaskStatus(task.id, 'DONE')
      onSuccess()
    } catch (err) {
      setError(err.response?.data?.error ?? 'Error al completar la tarea. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-full max-w-md mx-4">
        <h2 className="text-base font-bold text-white mb-1">Completar tarea</h2>
        <p className="text-sm text-gray-400 mb-4">
          Confirma que todos los ítems de DoD están completados.
        </p>

        {/* Items list with inline toggle */}
        <div className="space-y-1.5 mb-3">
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

        {/* Progress summary */}
        <p className="text-xs text-gray-500 mb-4">
          {done} de {total} ítems completados
        </p>

        {/* Error zone — only visible after 422 */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Button row */}
        <div className="flex justify-end gap-3 mt-4">
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-sm"
          >
            Dejar sin cambios
          </button>
          <button
            onClick={handleSubmit}
            disabled={!allComplete || loading}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg min-h-[44px] transition-colors"
          >
            {loading ? 'Completando...' : 'Marcar como DONE'}
          </button>
        </div>
      </div>
    </div>
  )
}
