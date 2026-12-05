import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export function requireAuth(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return res.status(401).json({ error: 'Authentication required.' })
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) return res.status(401).json({ error: 'Invalid or expired token.' })
    req.userId = payload.sub
    return next()
  }
  catch { return res.status(401).json({ error: 'Invalid or expired token.' }) }
}
