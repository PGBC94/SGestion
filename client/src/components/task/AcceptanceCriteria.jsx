import { useState } from 'react'
import * as acceptanceApi from '../../api/acceptance.api.js'

export default function AcceptanceCriteria({ taskId, items = [], onRefresh, currentMember, task }) {
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState(null)
  const [rejectMode, setRejectMode] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const isPO = currentMember?.scrumRole === 'PRODUCT_OWNER'
  const isDev = currentMember?.scrumRole === 'DEVELOPER'
  const isSM = currentMember?.scrumRole === 'SCRUM_MASTER'
  const isInReview = task?.status === 'IN_REVIEW'
  const isInProgress = task?.status === 'IN_PROGRESS'
  const canAddItems = isPO || isSM
  const isInActiveSprint = task?.sprint?.status === 'ACTIVE'

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newText.trim()) return
    setAdding(true)
    try {
      await acceptanceApi.createItem(taskId, { description: newText.trim() })
      setNewText('')
      onRefresh()
    } finally {
      setAdding(false)
    }
  }

  const handleToggle = async (item) => {
    if (!isPO) return
    await acceptanceApi.updateItem(item.id, { passed: !item.passed })
    onRefresh()
  }

  const handleDelete = async (itemId) => {
    await acceptanceApi.deleteItem(itemId)
    onRefresh()
  }

  const handleSubmitForReview = async () => {
    setReviewLoading(true)
    setReviewError(null)
    try {
      await acceptanceApi.submitForReview(taskId)
      onRefresh()
    } catch (err) {
      setReviewError(err.response?.data?.error ?? 'Error al enviar la tarea a revisión. Intenta de nuevo.')
    } finally {
      setReviewLoading(false)
    }
  }

  const handleApproveReview = async () => {
    setReviewLoading(true)
    setReviewError(null)
    try {
      await acceptanceApi.approveReview(taskId)
      onRefresh()
    } catch (err) {
      setReviewError(err.response?.data?.error ?? 'Error al aprobar la revisión. Intenta de nuevo.')
    } finally {
      setReviewLoading(false)
    }
  }

  const handleRejectReview = async () => {
    setReviewLoading(true)
    setReviewError(null)
    try {
      await acceptanceApi.rejectReview(taskId, { reason: rejectReason })
      setRejectMode(false)
      setRejectReason('')
      onRefresh()
    } catch (err) {
      setReviewError(err.response?.data?.error ?? 'Error al rechazar la revisión. Intenta de nuevo.')
    } finally {
      setReviewLoading(false)
    }
  }

  return (
    <div>
      {/* Rejection callout banner */}
      {task?.rejectionReason && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 mb-4">
          <p className="text-xs font-bold text-yellow-400 mb-1">Revisión rechazada</p>
          <p className="text-sm text-yellow-300">{task.rejectionReason}</p>
        </div>
      )}

      {/* Section heading */}
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold text-gray-300">
          Criterios de Aceptación{' '}
          {items.length > 0 && (
            <span className="text-gray-500 font-normal">({items.filter((i) => i.passed).length}/{items.length})</span>
          )}
        </h4>
      </div>

      {/* AC items list */}
      <div className="space-y-1.5 mb-3">
        {items.length === 0 ? (
          <p className="text-gray-500 text-sm">
            Sin criterios de aceptación. El Scrum Master o PO puede agregar ítems.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`flex items-start gap-2 group rounded px-1 py-0.5 ${item.passed ? 'bg-green-500/5' : ''}`}
            >
              <input
                type="checkbox"
                checked={item.passed}
                onChange={() => isPO && handleToggle(item)}
                disabled={!isPO}
                className={`mt-0.5 cursor-pointer ${isPO ? 'accent-indigo-500' : 'accent-gray-500'}`}
              />
              <span className={`text-sm flex-1 ${item.passed ? 'text-green-400' : 'text-gray-300'}`}>
                {item.description}
              </span>
              {canAddItems && (
                <button
                  onClick={() => handleDelete(item.id)}
                  className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all text-xs"
                >
                  ✕
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add item form (PO or SM only) */}
      {canAddItems && (
        <form onSubmit={handleAdd} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Agregar criterio..."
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
      )}

      {/* Review action section */}
      {isDev && isInProgress && isInActiveSprint && (
        <button
          onClick={handleSubmitForReview}
          disabled={reviewLoading}
          title={!isInActiveSprint ? 'La tarea debe estar en un sprint activo' : undefined}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg min-h-[44px] w-full mt-4 transition-colors"
        >
          {reviewLoading ? 'Enviando...' : 'Enviar a revisión'}
        </button>
      )}

      {isDev && isInReview && (
        <div className="mt-4">
          <span className="text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full text-xs">
            En revisión
          </span>
        </div>
      )}

      {isPO && isInReview && (
        <div className="mt-4">
          <div className="flex gap-3">
            <button
              onClick={handleApproveReview}
              disabled={reviewLoading}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg min-h-[44px] transition-colors"
            >
              {reviewLoading && !rejectMode ? 'Aprobando...' : 'Aprobar revisión'}
            </button>
            <button
              onClick={() => setRejectMode(true)}
              disabled={reviewLoading}
              className="flex-1 border border-red-500 text-red-400 hover:bg-red-500/10 disabled:opacity-50 text-sm px-4 py-2 rounded-lg min-h-[44px] transition-colors"
            >
              Rechazar
            </button>
          </div>

          {rejectMode && (
            <div className="mt-3">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Razón del rechazo"
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 mb-2"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => { setRejectMode(false); setRejectReason('') }}
                  className="text-gray-400 hover:text-white text-sm"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleRejectReview}
                  disabled={reviewLoading || !rejectReason.trim()}
                  className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm px-4 py-1.5 rounded-lg transition-colors"
                >
                  {reviewLoading ? 'Rechazando...' : 'Confirmar rechazo'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {reviewError && (
        <p className="text-sm text-red-400 mt-1">{reviewError}</p>
      )}
    </div>
  )
}
