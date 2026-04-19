import { useState, useEffect } from 'react'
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
import * as dodApi from '../../api/dod.api.js'

function SortableDodItem({ item, isSM, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group flex items-center gap-2 px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg"
    >
      {isSM && (
        <span
          {...attributes}
          {...listeners}
          className="text-gray-600 cursor-grab select-none text-sm"
        >
          ⠿
        </span>
      )}
      <span className="flex-1 text-sm text-white">{item.text}</span>
      {isSM && (
        <button
          onClick={() => onDelete(item.id)}
          className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-opacity text-xs px-1"
          title="Eliminar ítem"
        >
          ✕
        </button>
      )}
    </div>
  )
}

export default function DodTemplateManager({ projectId, currentMember }) {
  const [items, setItems] = useState([])
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(true)

  const isSM = currentMember?.scrumRole === 'SCRUM_MASTER'

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const loadTemplate = () =>
    dodApi
      .getTemplate(projectId)
      .then((template) => setItems(template?.items ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))

  useEffect(() => {
    if (!projectId) return
    setLoading(true)
    loadTemplate()
  }, [projectId])

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = items.findIndex((i) => i.id === active.id)
    const newIndex = items.findIndex((i) => i.id === over.id)
    const reordered = arrayMove(items, oldIndex, newIndex)
    setItems(reordered)
    dodApi
      .reorderItems(
        projectId,
        reordered.map((item, i) => ({ id: item.id, order: i }))
      )
      .catch(() => loadTemplate())
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newText.trim() || adding) return
    setAdding(true)
    try {
      await dodApi.createItem(projectId, { text: newText.trim() })
      setNewText('')
      await loadTemplate()
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = async (itemId) => {
    await dodApi.deleteItem(itemId)
    await loadTemplate()
  }

  if (loading) {
    return <p className="text-gray-500 text-sm text-center py-8">Cargando plantilla…</p>
  }

  if (!isSM) {
    return (
      <div>
        {items.length > 0 && (
          <div className="space-y-1 mb-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg"
              >
                <span className="text-sm text-white">{item.text}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-gray-500 text-sm text-center py-8">
          Solo el Scrum Master puede gestionar la plantilla de DoD.
        </p>
      </div>
    )
  }

  return (
    <div>
      {items.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-8">
          No hay ítems de DoD. Agrega ítems para que se apliquen al iniciar el sprint.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={items.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-1 mb-3">
              {items.map((item) => (
                <SortableDodItem
                  key={item.id}
                  item={item}
                  isSM={isSM}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <form onSubmit={handleAdd} className="flex gap-2 mt-3">
        <input
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Nuevo ítem de DoD..."
          className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:border-indigo-500 outline-none"
        />
        <button
          type="submit"
          disabled={!newText.trim() || adding}
          className="text-gray-400 hover:text-white px-2 disabled:opacity-50"
        >
          +
        </button>
      </form>
    </div>
  )
}
