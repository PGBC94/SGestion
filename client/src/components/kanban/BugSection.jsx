import { useState } from 'react'
import * as bugsApi from '../../api/bugs.api.js'
import { Priority, BugStatus, PRIORITY_LABELS, BUG_STATUS_LABELS } from '../../constants/enums.js'

const SEVERITY_COLORS = {
  LOW: 'text-slate-400',
  MEDIUM: 'text-yellow-400',
  HIGH: 'text-orange-400',
  CRITICAL: 'text-red-500',
}

export default function BugSection({ taskId, bug, onRefresh }) {
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    severity: Priority.MEDIUM,
    stepsToReproduce: '',
    expectedBehavior: '',
    actualBehavior: '',
    fixDescription: '',
    status: BugStatus.OPEN,
  })
  const [editField, setEditField] = useState(null)
  const [editValue, setEditValue] = useState('')

  const handleCreate = async () => {
    setCreating(true)
    try {
      await bugsApi.createBug(taskId, form)
      onRefresh()
    } finally {
      setCreating(false)
    }
  }

  const handleFieldSave = async (field, value) => {
    await bugsApi.updateBug(bug.id, { [field]: value })
    setEditField(null)
    onRefresh()
  }

  const handleDelete = async () => {
    if (!window.confirm('¿Eliminar el registro de bug?')) return
    await bugsApi.deleteBug(bug.id)
    onRefresh()
  }

  if (!bug) {
    return (
      <div>
        <h4 className="text-sm font-semibold text-gray-300 mb-3">Bug</h4>
        <div className="rounded-lg border border-dashed border-gray-700 p-4 text-center">
          <p className="text-sm text-gray-500 mb-3">Sin bug reportado</p>
          <div className="space-y-2 text-left mb-3">
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
            >
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <textarea
              placeholder="Pasos para reproducir..."
              value={form.stepsToReproduce}
              onChange={(e) => setForm({ ...form, stepsToReproduce: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none resize-none"
              rows={2}
            />
          </div>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-400 text-sm px-4 py-1.5 rounded transition-colors"
          >
            {creating ? 'Reportando...' : 'Reportar bug'}
          </button>
        </div>
      </div>
    )
  }

  const fields = [
    { key: 'stepsToReproduce', label: 'Pasos para reproducir', multiline: true },
    { key: 'expectedBehavior', label: 'Comportamiento esperado', multiline: true },
    { key: 'actualBehavior', label: 'Comportamiento actual', multiline: true },
    { key: 'fixDescription', label: 'Descripción del fix', multiline: true },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-300">Bug</h4>
        <button onClick={handleDelete} className="text-xs text-gray-600 hover:text-red-400">
          Eliminar
        </button>
      </div>

      <div className="space-y-3">
        {/* Severity & Status */}
        <div className="flex gap-3">
          <div className="flex-1">
            <p className="text-xs text-gray-500 mb-1">Severidad</p>
            <select
              value={bug.severity}
              onChange={(e) => handleFieldSave('severity', e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
            >
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <p className="text-xs text-gray-500 mb-1">Estado</p>
            <select
              value={bug.status}
              onChange={(e) => handleFieldSave('status', e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
            >
              {Object.entries(BUG_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {fields.map(({ key, label, multiline }) => (
          <div key={key}>
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            {editField === key ? (
              <div className="flex flex-col gap-1">
                <textarea
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-full bg-gray-800 border border-indigo-500 rounded px-2 py-1.5 text-sm text-white focus:outline-none resize-none"
                  rows={3}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleFieldSave(key, editValue)}
                    className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded"
                  >
                    Guardar
                  </button>
                  <button
                    onClick={() => setEditField(null)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => { setEditField(key); setEditValue(bug[key] ?? '') }}
                className="min-h-8 px-2 py-1.5 rounded cursor-pointer hover:bg-gray-800 transition-colors text-sm text-gray-400"
              >
                {bug[key] || <span className="text-gray-600 italic">Click para editar...</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
