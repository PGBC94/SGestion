import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import useAuthStore from '../stores/useAuthStore.js'
import { getMe } from '../api/auth.api.js'

export default function ProtectedRoute() {
  const { isAuthenticated, setUser } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated) {
      getMe()
        .then((data) => setUser(data.user))
        .catch(() => {})
    }
  }, [isAuthenticated, setUser])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
