let _io = null

export const setIO = (io) => {
  _io = io
}

export const getIO = () => _io

export function emitToProject(projectId, event, data) {
  const io = getIO()
  if (!io) return
  io.to(`project:${projectId}`).emit(event, data)
}
