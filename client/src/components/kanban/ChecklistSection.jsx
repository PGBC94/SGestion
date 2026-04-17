import { useState } from 'react'
import * as checklistsApi from '../../api/checklists.api.js'

export default function ChecklistSection({ taskId, items = [], onRefresh }) {
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)

  const total = items.length
  const done = items.filter((i) => i.completed).length
  const progress = total > 0 ? Math.round((done / total) * 100) : 0

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newText.trim()) return
    setAdding(true)
    try {
      await checklistsApi.createItem(taskId, { text: newText.trim() })
      setNewText('')
      onRefresh()
    } finally {
      setAdding(false)
    }
  }

  const handleToggle = async (item) => {
    await checklistsApi.updateItem(item.id, { completed: !item.completed })
    onRefresh()
  }

  const handleDelete = async (itemId) => {
    await checklistsApi.deleteItem(itemId)
    onRefresh()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-300">
          Checklist{' '}
          {total > 0 && (
            <span className="text-gray-500 font-normal">({done}/{total})</span>
          )}
        </h4>
      </div>

      {total > 0 && (
        <div className="mb-3 h-1.5 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="space-y-1.5 mb-3">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-2 group">
            <input
              type="checkbox"
              checked={item.completed}
              onChange={() => handleToggle(item)}
              className="mt-0.5 accent-indigo-500 cursor-pointer"
            />
            <span
              className={`text-sm flex-1 ${
                item.completed ? 'line-through text-gray-500' : 'text-gray-300'
              }`}
            >
              {item.text}
            </span>
            <button
              onClick={() => handleDelete(item.id)}
              className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all text-xs"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Agregar ítem..."
          className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={adding || !newText.trim()}
          className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded transition-colors"
        >
          +
        </button>
      </form>
    </div>
  )
}
