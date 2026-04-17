import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useAuthStore from '../../stores/useAuthStore.js'
import useTimeStore from '../../stores/useTimeStore.js'
import { logout } from '../../api/auth.api.js'

function formatElapsed(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function Navbar() {
  const { user, logout: logoutStore } = useAuthStore()
  const { activeLog, isRunning, elapsed, tick } = useTimeStore()
  const navigate = useNavigate()
  const intervalRef = useRef(null)

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => tick(), 1000)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [isRunning, tick])

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem('refreshToken')
    try {
      await logout(refreshToken)
    } catch {}
    logoutStore()
    navigate('/login')
  }

  return (
    <header className="h-14 bg-gray-950 border-b border-gray-800 flex items-center justify-between px-4 flex-shrink-0">
      <Link to="/projects" className="text-lg font-bold text-white">
        SGestion
      </Link>

      <div className="flex items-center gap-4">
        {isRunning && activeLog && (
          <Link
            to={`/projects/${activeLog.projectId}/board`}
            className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/30 px-3 py-1.5 rounded-full text-indigo-400 text-sm hover:bg-indigo-500/20 transition-colors"
          >
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" />
            <span className="max-w-32 truncate">{activeLog.taskTitle}</span>
            <span className="font-mono font-medium">{formatElapsed(elapsed)}</span>
          </Link>
        )}

        {user && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                {user.name?.[0]?.toUpperCase() ?? '?'}
              </div>
              <span className="text-sm text-gray-300 hidden sm:block">{user.name}</span>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-gray-500 hover:text-gray-300 transition-colors"
            >
              Salir
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
