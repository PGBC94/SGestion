import { useEffect, useState } from 'react'
import useTaskStore from '../../stores/useTaskStore.js'
import useProjectStore from '../../stores/useProjectStore.js'
import useAuthStore from '../../stores/useAuthStore.js'
import ChecklistSection from './ChecklistSection.jsx'
import BugSection from './BugSection.jsx'
import TimeSection from './TimeSection.jsx'
import LabelsSection from './LabelsSection.jsx'
import AcceptanceCriteria from '../task/AcceptanceCriteria.jsx'
import DefinitionOfDone from '../task/DefinitionOfDone.jsx'
import {
  TaskStatus,
  TaskType,
  Priority,
  TASK_TYPE_LABELS,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  TASK_TYPE_COLORS,
} from '../../constants/enums.js'

const TABS = ['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']

function EditableField({ label, value, onSave, multiline = false, as: Component = 'text' }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value ?? '')

  const handleSave = () => {
    onSave(val)
    setEditing(false)
  }

  if (editing) {
    return (
      <div>
        <p className="text-xs text-gray-500 mb-1">{label}</p>
        {multiline ? (
          <textarea
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full bg-gray-800 border border-indigo-500 rounded px-2 py-1.5 text-sm text-white focus:outline-none resize-none"
            rows={4}
            autoFocus
          />
        ) : (
          <input
            type="text"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full bg-gray-800 border border-indigo-500 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
            autoFocus
          />
        )}
        <div className="flex gap-2 mt-1">
          <button
            onClick={handleSave}
            className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded"
          >
            Guardar
          </button>
          <button onClick={() => setEditing(false)} className="text-xs text-gray-400 hover:text-white">
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <div
        onClick={() => { setEditing(true); setVal(value ?? '') }}
        className="px-2 py-1.5 rounded cursor-pointer hover:bg-gray-800 transition-colors text-sm min-h-8"
      >
        {value || <span className="text-gray-600 italic">Click para editar...</span>}
      </div>
    </div>
  )
}

export default function TaskDetail() {
  const { selectedTaskId, fullTask, setSelectedTask, updateTask, deleteTask, refreshFullTask } =
    useTaskStore()
  const currentProject = useProjectStore((s) => s.currentProject)
  const user = useAuthStore((s) => s.user)
  const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
  const [activeTab, setActiveTab] = useState('Info')

  useEffect(() => {
    setActiveTab('Info')
  }, [selectedTaskId])

  if (!selectedTaskId) return null

  if (!fullTask) {
    return (
      <div className="fixed inset-y-0 right-0 w-[480px] bg-gray-900 border-l border-gray-800 flex items-center justify-center z-40">
        <div className="text-gray-500 text-sm">Cargando...</div>
      </div>
    )
  }

  const handleUpdate = async (data) => {
    await updateTask(fullTask.id, data)
    await refreshFullTask()
  }

  const isSprintActive = fullTask?.sprint?.status === 'ACTIVE'

  const handleFieldChange = async (field, value) => {
    await handleUpdate({ [field]: value })
  }

  const handleDelete = async () => {
    if (!window.confirm('¿Eliminar esta tarea? Esta acción no se puede deshacer.')) return
    await deleteTask(fullTask.id)
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-30 bg-black/20"
        onClick={() => setSelectedTask(null)}
      />

      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 w-[480px] bg-gray-900 border-l border-gray-800 flex flex-col z-40 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between p-4 border-b border-gray-800">
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${TASK_TYPE_COLORS[fullTask.type]}`}>
                {TASK_TYPE_LABELS[fullTask.type]}
              </span>
              <div className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[fullTask.priority]}`} />
            </div>
            <h2 className="text-white font-semibold leading-snug">{fullTask.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDelete}
              className="text-gray-600 hover:text-red-400 transition-colors text-sm"
            >
              🗑
            </button>
            <button
              onClick={() => setSelectedTask(null)}
              className="text-gray-500 hover:text-white transition-colors text-lg leading-none"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-800">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'text-indigo-400 border-b-2 border-indigo-400'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'Info' && (
            <div className="space-y-4">
              <EditableField
                label="Título"
                value={fullTask.title}
                onSave={(v) => handleUpdate({ title: v })}
              />
              <EditableField
                label="Descripción"
                value={fullTask.description}
                onSave={(v) => handleUpdate({ description: v })}
                multiline
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Estado</p>
                  <select
                    value={fullTask.status}
                    onChange={(e) => handleUpdate({ status: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
                  >
                    {Object.values(TaskStatus).map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Tipo</p>
                  <select
                    value={fullTask.type}
                    onChange={(e) => handleUpdate({ type: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
                  >
                    {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Prioridad</p>
                  <select
                    value={fullTask.priority}
                    onChange={(e) => handleUpdate({ priority: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
                  >
                    {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Horas estimadas</p>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={fullTask.estimatedHours ?? ''}
                    onChange={(e) =>
                      handleUpdate({ estimatedHours: e.target.value ? parseFloat(e.target.value) : null })
                    }
                    className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
                  />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Puntos de historia</p>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={fullTask.storyPoints ?? ''}
                    disabled={isSprintActive}
                    aria-disabled={isSprintActive}
                    title={isSprintActive ? 'Bloqueado durante sprint activo' : undefined}
                    onChange={(e) =>
                      handleFieldChange('storyPoints', e.target.value === '' ? null : Number(e.target.value))
                    }
                    className={`w-full bg-gray-800 border rounded px-2 py-1.5 text-sm text-white focus:outline-none ${
                      isSprintActive
                        ? 'border-gray-800 text-gray-600 cursor-not-allowed'
                        : 'border-gray-700 focus:border-indigo-500'
                    }`}
                  />
                  {isSprintActive && (
                    <p className="text-xs text-gray-600 mt-0.5">Bloqueado durante sprint activo</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Fecha límite</p>
                <input
                  type="date"
                  value={fullTask.dueDate ? fullTask.dueDate.split('T')[0] : ''}
                  onChange={(e) =>
                    handleUpdate({ dueDate: e.target.value ? new Date(e.target.value).toISOString() : null })
                  }
                  className="bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white focus:outline-none"
                />
              </div>

              <div className="text-xs text-gray-600">
                <p>Creado por: {fullTask.reporter?.name}</p>
                <p>Creado: {new Date(fullTask.createdAt).toLocaleDateString('es')}</p>
              </div>
            </div>
          )}

          {activeTab === 'Criterios' && (
            <AcceptanceCriteria
              taskId={fullTask.id}
              items={fullTask.acceptanceCriteria ?? []}
              onRefresh={refreshFullTask}
              currentMember={currentMember}
              task={fullTask}
            />
          )}

          {activeTab === 'DoD' && (
            <DefinitionOfDone
              taskId={fullTask.id}
              items={fullTask.dodCompletions ?? []}
              onRefresh={refreshFullTask}
              currentMember={currentMember}
            />
          )}

          {activeTab === 'Checklist' && (
            <ChecklistSection
              taskId={fullTask.id}
              items={fullTask.checklist ?? []}
              onRefresh={refreshFullTask}
            />
          )}

          {activeTab === 'Bug' && (
            <BugSection
              taskId={fullTask.id}
              bug={fullTask.bug}
              onRefresh={refreshFullTask}
            />
          )}

          {activeTab === 'Tiempo' && (
            <TimeSection task={fullTask} onRefresh={refreshFullTask} />
          )}

          {activeTab === 'Labels' && (
            <LabelsSection task={fullTask} onRefresh={refreshFullTask} />
          )}
        </div>
      </div>
    </>
  )
}
