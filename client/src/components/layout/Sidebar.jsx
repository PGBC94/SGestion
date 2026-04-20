import { NavLink, useParams } from 'react-router-dom'
import useProjectStore from '../../stores/useProjectStore.js'
import useAuthStore from '../../stores/useAuthStore.js'

const ProjectNav = ({ project }) => {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const currentProject = useProjectStore((s) => s.currentProject)

  if (!id || id !== project.id) return null

  const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
  const canViewSettings = currentMember != null

  const navLinks = [
    { to: `/projects/${project.id}/board`, label: 'Sprint' },
    { to: `/projects/${project.id}/backlog`, label: 'Backlog' },
    { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
    { to: `/projects/${project.id}/time`, label: 'Tiempo' },
    { to: `/projects/${project.id}/cost`, label: 'Costo' },
    { to: `/projects/${project.id}/analytics`, label: 'Analíticas' },
  ]

  return (
    <div className="ml-3 mt-1 space-y-0.5 border-l border-gray-800 pl-3">
      {navLinks.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `block px-2 py-1.5 rounded text-sm transition-colors ${
              isActive ? 'text-indigo-400 bg-indigo-500/10' : 'text-gray-500 hover:text-gray-300'
            }`
          }
        >
          {label}
        </NavLink>
      ))}
      {canViewSettings && (
        <NavLink
          to={`/projects/${project.id}/settings`}
          className={({ isActive }) =>
            `block px-2 py-1.5 rounded text-sm transition-colors ${
              isActive ? 'text-indigo-400 bg-indigo-500/10' : 'text-gray-500 hover:text-gray-300'
            }`
          }
        >
          Configuración
        </NavLink>
      )}
    </div>
  )
}

export default function Sidebar() {
  const { projects } = useProjectStore()

  return (
    <aside className="w-56 flex-shrink-0 bg-gray-950 border-r border-gray-800 overflow-y-auto">
      <div className="p-4">
        <NavLink
          to="/projects"
          end
          className={({ isActive }) =>
            `block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-indigo-500/10 text-indigo-400'
                : 'text-gray-400 hover:text-white hover:bg-gray-800'
            }`
          }
        >
          Proyectos
        </NavLink>

        {projects.length > 0 && (
          <div className="mt-4">
            <p className="px-3 text-xs font-medium text-gray-600 uppercase tracking-wider mb-2">
              Mis proyectos
            </p>
            <div className="space-y-0.5">
              {projects.map((project) => (
                <div key={project.id}>
                  <NavLink
                    to={`/projects/${project.id}/board`}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        isActive
                          ? 'text-white bg-gray-800'
                          : 'text-gray-400 hover:text-white hover:bg-gray-800'
                      }`
                    }
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="truncate">{project.name}</span>
                  </NavLink>
                  <ProjectNav project={project} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
