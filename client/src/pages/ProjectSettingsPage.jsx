import { useParams } from 'react-router-dom'
import { useState } from 'react'
import useProjectStore from '../stores/useProjectStore.js'
import useAuthStore from '../stores/useAuthStore.js'
import { ScrumRole, SCRUM_ROLE_LABELS, ProjectRole } from '../constants/enums.js'
import * as sprintsApi from '../api/sprints.api.js'
import * as costApi from '../api/cost.api.js'
import DodTemplateManager from '../components/project/DodTemplateManager.jsx'

const ROLE_BADGE = {
  [ScrumRole.SCRUM_MASTER]: 'text-indigo-400 bg-indigo-500/10',
  [ScrumRole.PRODUCT_OWNER]: 'text-purple-400 bg-purple-500/10',
  [ScrumRole.DEVELOPER]: 'text-blue-400 bg-blue-500/10',
  [ScrumRole.VIEWER]: 'text-gray-400 bg-gray-800',
}

export default function ProjectSettingsPage() {
  const { id: projectId } = useParams()
  const currentProject = useProjectStore((s) => s.currentProject)
  const user = useAuthStore((s) => s.user)
  const [errors, setErrors] = useState({})
  const [activeTab, setActiveTab] = useState('Miembros')
  const [rateData, setRateData] = useState({})
  const [rateSaving, setRateSaving] = useState({})
  const [rateMsg, setRateMsg] = useState({})

  const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
  const canEditRoles =
    currentMember?.role === ProjectRole.OWNER || currentMember?.role === ProjectRole.ADMIN

  const updateProject = useProjectStore((s) => s.updateProject)

  const members = currentProject?.members ?? []

  const handleRoleChange = async (memberId, scrumRole) => {
    try {
      await sprintsApi.updateScrumRole(projectId, memberId, scrumRole)
      setErrors((e) => ({ ...e, [memberId]: null }))
      const latestMembers = useProjectStore.getState().currentProject?.members ?? []
      updateProject(projectId, {
        members: latestMembers.map((m) =>
          m.userId === memberId ? { ...m, scrumRole } : m
        ),
      })
    } catch (err) {
      setErrors((e) => ({
        ...e,
        [memberId]: err.response?.data?.error ?? 'Error al actualizar rol.',
      }))
    }
  }

  const handleSaveRate = async (member) => {
    const companyId = currentProject?.companyId
    if (!companyId) return
    const data = rateData[member.userId] ?? {}
    const hourlyRate = data.hourlyRate !== '' && data.hourlyRate != null
      ? parseFloat(data.hourlyRate)
      : null
    const currency = data.currency ?? 'USD'

    setRateSaving((s) => ({ ...s, [member.userId]: true }))
    setRateMsg((s) => ({ ...s, [member.userId]: null }))

    try {
      await costApi.updateMemberRate(companyId, member.userId, { hourlyRate, currency })
      setRateMsg((s) => ({ ...s, [member.userId]: { type: 'success', text: 'Guardado' } }))
      setTimeout(() => {
        setRateMsg((s) => ({ ...s, [member.userId]: null }))
      }, 2000)
    } catch (err) {
      setRateMsg((s) => ({
        ...s,
        [member.userId]: { type: 'error', text: 'Error al guardar' },
      }))
    } finally {
      setRateSaving((s) => ({ ...s, [member.userId]: false }))
    }
  }

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white">Configuración del proyecto</h2>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-800 mb-6">
        {['Miembros', 'DoD', 'Tarifas'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-normal transition-colors ${
              activeTab === tab
                ? 'text-indigo-400 border-b-2 border-indigo-400'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Miembros' && (
        <div>
          <h3 className="text-base font-bold text-white mb-3">Miembros del proyecto</h3>
          <div className="space-y-1">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 px-3 py-2.5 bg-gray-900 border border-gray-800 rounded-lg"
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-sm text-white flex-shrink-0">
                  {member.user?.name?.charAt(0)?.toUpperCase() ?? '?'}
                </div>
                {/* Name + email */}
                <div className="flex-1">
                  <p className="text-sm text-white font-bold">{member.user?.name}</p>
                  <p className="text-xs text-gray-500">{member.user?.email}</p>
                </div>
                {/* ScrumRole badge */}
                {member.scrumRole && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${ROLE_BADGE[member.scrumRole] ?? 'text-gray-400 bg-gray-800'}`}
                  >
                    {SCRUM_ROLE_LABELS[member.scrumRole] ?? member.scrumRole}
                  </span>
                )}
                {/* Role dropdown — OWNER/ADMIN only */}
                {canEditRoles && (
                  <select
                    value={member.scrumRole ?? ''}
                    onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                    className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="" disabled>
                      Asignar rol
                    </option>
                    <option value="SCRUM_MASTER">Scrum Master</option>
                    <option value="PRODUCT_OWNER">Product Owner</option>
                    <option value="DEVELOPER">Developer</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                )}
                {errors[member.userId] && (
                  <p className="text-xs text-red-400">{errors[member.userId]}</p>
                )}
              </div>
            ))}
          </div>
          {members.length === 0 && (
            <p className="text-gray-500 text-sm text-center py-8">
              No hay miembros en este proyecto.
            </p>
          )}
        </div>
      )}

      {activeTab === 'DoD' && (
        <DodTemplateManager projectId={projectId} currentMember={currentMember} />
      )}

      {activeTab === 'Tarifas' && canEditRoles && (
        <div className="space-y-2">
          {members.map((member) => {
            const saving = rateSaving[member.userId] ?? false
            const msg = rateMsg[member.userId]
            const current = rateData[member.userId] ?? { hourlyRate: '', currency: 'USD' }
            return (
              <div
                key={member.userId}
                className="flex items-center gap-3 px-3 py-2.5 bg-gray-900 border border-gray-800 rounded-lg"
              >
                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
                  {member.user?.name?.charAt(0).toUpperCase() ?? '?'}
                </div>
                <div className="flex-1">
                  <p className="text-sm text-white font-bold">{member.user?.name}</p>
                  <p className="text-xs text-gray-500">{member.user?.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">$</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                    value={current.hourlyRate}
                    onChange={(e) =>
                      setRateData((d) => ({
                        ...d,
                        [member.userId]: { ...current, hourlyRate: e.target.value },
                      }))
                    }
                    className="w-24 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={current.currency}
                    onChange={(e) =>
                      setRateData((d) => ({
                        ...d,
                        [member.userId]: { ...current, currency: e.target.value },
                      }))
                    }
                    className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="ARS">ARS</option>
                  </select>
                  <button
                    onClick={() => handleSaveRate(member)}
                    disabled={saving}
                    className="text-xs bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-2 py-1 rounded"
                  >
                    {saving ? '...' : 'Guardar tarifa'}
                  </button>
                  {msg && (
                    <span
                      className={`text-xs ml-1 ${msg.type === 'success' ? 'text-emerald-400' : 'text-red-400'}`}
                    >
                      {msg.text}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {activeTab === 'Tarifas' && !canEditRoles && (
        <p className="text-sm text-gray-500">Solo los administradores del proyecto pueden gestionar tarifas.</p>
      )}
    </div>
  )
}
