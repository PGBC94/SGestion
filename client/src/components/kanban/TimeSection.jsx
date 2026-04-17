import { useEffect, useRef } from 'react'
import useTimeStore from '../../stores/useTimeStore.js'
import useTaskStore from '../../stores/useTaskStore.js'

function formatDuration(minutes) {
  if (!minutes) return '0m'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

function formatElapsed(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function TimeSection({ task, onRefresh }) {
  const { activeLog, isRunning, elapsed, tick, startTimer, stopTimer } = useTimeStore()
  const { refreshFullTask } = useTaskStore()
  const intervalRef = useRef(null)

  const isThisTask = activeLog?.taskId === task.id
  const timeLogs = task.timeLogs ?? []
  const totalMinutes = timeLogs
    .filter((l) => l.durationMinutes != null)
    .reduce((sum, l) => sum + l.durationMinutes, 0)

  useEffect(() => {
    if (isThisTask && isRunning) {
      intervalRef.current = setInterval(() => tick(), 1000)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [isThisTask, isRunning, tick])

  const handleStart = async () => {
    // Get project from current task — need to look it up
    await startTimer(task.id, task.title, task.projectId)
  }

  const handleStop = async () => {
    await stopTimer()
    onRefresh()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-300">
          Tiempo{' '}
          <span className="text-gray-500 font-normal">({formatDuration(totalMinutes)})</span>
        </h4>
      </div>

      {/* Timer control */}
      <div className="mb-4">
        {isThisTask && isRunning ? (
          <div className="flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-3 py-2">
            <span className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse" />
            <span className="text-indigo-300 font-mono text-sm font-medium flex-1">
              {formatElapsed(elapsed)}
            </span>
            <button
              onClick={handleStop}
              className="bg-red-600/20 hover:bg-red-600/40 border border-red-500/30 text-red-400 text-xs px-3 py-1 rounded transition-colors"
            >
              Detener
            </button>
          </div>
        ) : (
          <button
            onClick={handleStart}
            disabled={isRunning && !isThisTask}
            title={isRunning && !isThisTask ? 'Ya tienes un timer activo en otra tarea' : ''}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed border border-gray-700 text-gray-300 text-sm px-3 py-2 rounded-lg transition-colors"
          >
            ▶ Iniciar timer
          </button>
        )}
      </div>

      {/* Time log list */}
      {timeLogs.length > 0 && (
        <div className="space-y-1.5">
          {timeLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center gap-2 text-sm text-gray-400 py-1 border-b border-gray-800 last:border-0"
            >
              <div
                className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                title={log.user?.name}
              >
                {log.user?.name?.[0]?.toUpperCase() ?? '?'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-white font-medium">{formatDuration(log.durationMinutes)}</span>
                  {log.summary && <span className="truncate text-gray-500">{log.summary}</span>}
                  {!log.endedAt && (
                    <span className="text-xs bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded-full">
                      activo
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-600">
                  {new Date(log.startedAt).toLocaleDateString('es', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
