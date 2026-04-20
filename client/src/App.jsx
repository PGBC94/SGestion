import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import useAuthStore from './stores/useAuthStore.js'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AppLayout from './components/layout/AppLayout.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import ProjectsPage from './pages/ProjectsPage.jsx'
import SprintPage from './pages/SprintPage.jsx'
import BacklogPage from './pages/BacklogPage.jsx'
import ProjectSettingsPage from './pages/ProjectSettingsPage.jsx'
import BugsPage from './pages/BugsPage.jsx'
import TimePage from './pages/TimePage.jsx'
import CostPage from './pages/CostPage.jsx'
import AnalyticsPage from './pages/AnalyticsPage.jsx'

export default function App() {
  const loadFromStorage = useAuthStore((s) => s.loadFromStorage)

  useEffect(() => {
    loadFromStorage()
  }, [loadFromStorage])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/projects" replace />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id/board" element={<SprintPage />} />
            <Route path="/projects/:id/backlog" element={<BacklogPage />} />
            <Route path="/projects/:id/settings" element={<ProjectSettingsPage />} />
            <Route path="/projects/:id/bugs" element={<BugsPage />} />
            <Route path="/projects/:id/time" element={<TimePage />} />
            <Route path="/projects/:id/cost" element={<CostPage />} />
            <Route path="/projects/:id/analytics" element={<AnalyticsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
