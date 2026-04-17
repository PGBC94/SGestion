import { Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './Navbar.jsx'
import Sidebar from './Sidebar.jsx'
import { getProjects } from '../../api/projects.api.js'
import useProjectStore from '../../stores/useProjectStore.js'

export default function AppLayout() {
  const { setProjects } = useProjectStore()

  useEffect(() => {
    getProjects().then(setProjects).catch(() => {})
  }, [setProjects])

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
