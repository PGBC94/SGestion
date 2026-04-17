import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import KanbanBoard from '../components/kanban/KanbanBoard.jsx'
import TaskFilters from '../components/kanban/TaskFilters.jsx'
import TaskDetail from '../components/kanban/TaskDetail.jsx'
import useProjectStore from '../stores/useProjectStore.js'
import useTaskStore from '../stores/useTaskStore.js'
import { getProject } from '../api/projects.api.js'

export default function BoardPage() {
  const { id } = useParams()
  const { currentProject, setCurrentProject } = useProjectStore()
  const { fetchTasks } = useTaskStore()

  useEffect(() => {
    getProject(id)
      .then(setCurrentProject)
      .catch(() => {})
  }, [id, setCurrentProject])

  const handleFilterChange = () => {
    fetchTasks(id)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mb-4">
        <h2 className="text-xl font-bold text-white mb-1">
          {currentProject?.name ?? 'Cargando...'}
        </h2>
        <p className="text-gray-500 text-sm">Tablero Kanban</p>
      </div>

      <TaskFilters
        projectId={id}
        members={currentProject?.members ?? []}
      />

      <div className="flex-1 overflow-hidden">
        <KanbanBoard projectId={id} />
      </div>

      <TaskDetail />
    </div>
  )
}
