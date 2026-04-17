import { useState } from 'react'
import useLabelStore from '../../stores/useLabelStore.js'
import * as tasksApi from '../../api/tasks.api.js'

export default function LabelsSection({ task, onRefresh }) {
  const { labelsByProject, createLabel } = useLabelStore()
  const labels = labelsByProject[task.projectId] ?? []
  const taskLabelIds = new Set((task.labels ?? []).map((tl) => tl.labelId))

  const [showCreate, setShowCreate] = useState(false)
  const [newLabel, setNewLabel] = useState({ name: '', color: '#6366f1' })
  const [creating, setCreating] = useState(false)

  const handleToggle = async (labelId) => {
    if (taskLabelIds.has(labelId)) {
      await tasksApi.removeLabel(task.id, labelId)
    } else {
      await tasksApi.addLabel(task.id, labelId)
    }
    onRefresh()
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newLabel.name.trim()) return
    setCreating(true)
    try {
      const label = await createLabel(task.projectId, newLabel)
      await tasksApi.addLabel(task.id, label.id)
      setNewLabel({ name: '', color: '#6366f1' })
      setShowCreate(false)
      onRefresh()
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-300">Labels</h4>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="text-xs text-gray-500 hover:text-gray-300"
        >
          + Nueva
        </button>
      </div>

      {/* Current task labels */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {(task.labels ?? []).map(({ label }) => (
          <span
            key={label.id}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium"
            style={{ backgroundColor: `${label.color}25`, color: label.color, border: `1px solid ${label.color}40` }}
          >
            {label.name}
            <button
              onClick={() => handleToggle(label.id)}
              className="hover:opacity-70 leading-none"
            >
              ✕
            </button>
          </span>
        ))}
        {(task.labels ?? []).length === 0 && (
          <span className="text-xs text-gray-600">Sin labels</span>
        )}
      </div>

      {/* All project labels to add */}
      {labels.filter((l) => !taskLabelIds.has(l.id)).length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {labels
            .filter((l) => !taskLabelIds.has(l.id))
            .map((label) => (
              <button
                key={label.id}
                onClick={() => handleToggle(label.id)}
                className="text-xs px-2 py-1 rounded-full border border-dashed transition-colors hover:opacity-80"
                style={{ borderColor: `${label.color}60`, color: `${label.color}90` }}
              >
                + {label.name}
              </button>
            ))}
        </div>
      )}

      {/* Create new label */}
      {showCreate && (
        <form onSubmit={handleCreate} className="flex gap-2 mt-2">
          <input
            type="text"
            value={newLabel.name}
            onChange={(e) => setNewLabel({ ...newLabel, name: e.target.value })}
            placeholder="Nombre..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="color"
            value={newLabel.color}
            onChange={(e) => setNewLabel({ ...newLabel, color: e.target.value })}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
          />
          <button
            type="submit"
            disabled={creating || !newLabel.name.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs px-3 py-1.5 rounded transition-colors"
          >
            Crear
          </button>
        </form>
      )}
    </div>
  )
}
