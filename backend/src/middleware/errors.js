export function notFound(_req, res) { res.status(404).json({ error: 'Route not found.' }) }
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' })
  if (err?.code === 11000) return res.status(409).json({ error: 'A record with that value already exists.' })
  if (err?.name === 'ValidationError' || err?.name === 'CastError') return res.status(400).json({ error: err.message })
  console.error(err)
  res.status(err.status || 500).json({ error: err.status && err.status < 500 ? err.message : 'Internal server error.' })
}
