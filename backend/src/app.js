import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { body, query, validationResult } from 'express-validator'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { env } from './config/env.js'
import { User } from './models/User.js'
import { Group } from './models/Group.js'
import { GroupSnapshot } from './models/GroupSnapshot.js'
import { Settings } from './models/Settings.js'
import { ActivityLog } from './models/ActivityLog.js'
import { GroupPreparation } from './models/GroupPreparation.js'
import { requireAuth } from './middleware/auth.js'
import { errorHandler, notFound } from './middleware/errors.js'

export const app = express()
app.disable('x-powered-by')
if (env.nodeEnv === 'production') app.set('trust proxy', 1)
app.use(helmet())
app.use(cors({ origin(origin, cb) { cb(null, !origin || env.corsOrigins.includes(origin)) } }))
app.use(express.json({ limit: '256kb' }))
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }))
const validate = (req, res, next) => { const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ error: 'Invalid request.', details: errors.array().map(({ path, msg }) => ({ field: path, message: msg })) }); next() }
const tokenFor = user => jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn })
const emailRule = body('email').isEmail().normalizeEmail().withMessage('A valid email is required.')
app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.post('/api/auth/register', body('name').trim().isLength({ min: 1, max: 80 }), emailRule, body('password').isLength({ min: 10, max: 128 }), validate, async (req, res) => {
  const user = await User.create({ name: req.body.name, email: req.body.email, passwordHash: await bcrypt.hash(req.body.password, env.bcryptRounds) })
  await Settings.create({ userId: user.id })
  res.status(201).json({ token: tokenFor(user), user: { id: user.id, name: user.name, email: user.email } })
})
app.post('/api/auth/login', emailRule, body('password').isString().isLength({ min: 1, max: 128 }), validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash')
  if (!user || !await bcrypt.compare(req.body.password, user.passwordHash)) return res.status(401).json({ error: 'Email or password is incorrect.' })
  res.json({ token: tokenFor(user), user: { id: user.id, name: user.name, email: user.email } })
})
app.use('/api', requireAuth)
app.get('/api/auth/me', async (req, res) => { const user = await User.findById(req.userId); if (!user) return res.status(401).json({ error: 'User not found.' }); res.json({ user }) })
app.get('/api/settings', async (req, res) => res.json({ settings: await Settings.findOneAndUpdate({ userId: req.userId }, { $setOnInsert: { userId: req.userId } }, { upsert: true, new: true }) }))
app.patch('/api/settings', body('enabled').optional().isBoolean(), body('targetTime').optional({ nullable: true }).isISO8601(), body('captchaSolved').optional().isInt({ min: 0, max: 100000 }), validate, async (req, res) => {
  const allowed = Object.fromEntries(['enabled', 'captchaSolved'].filter(k => req.body[k] !== undefined).map(k => [k, req.body[k]]))
  if (req.body.targetTime !== undefined) allowed.targetTime = req.body.targetTime === null ? null : new Date(req.body.targetTime)
  const settings = await Settings.findOneAndUpdate({ userId: req.userId }, { $set: allowed, $setOnInsert: { userId: req.userId } }, { upsert: true, new: true, runValidators: true })
  await ActivityLog.create({ userId: req.userId, type: 'settings-updated', action: 'Settings updated', status: 'Saved' })
  res.json({ settings })
})
app.get('/api/groups', query('sourceTabId').optional().isString().isLength({ min: 1, max: 32 }), validate, async (req, res) => res.json({ groups: await Group.find({ userId: req.userId, ...(req.query.sourceTabId ? { sourceTabId: req.query.sourceTabId } : {}) }).sort({ lastSeenAt: -1 }) }))
app.post('/api/groups/snapshot', body('sourceTabId').isString().isLength({ min: 1, max: 32 }), body('tableStatus').isIn(['ready', 'empty', 'multiple-matching-tables', 'unrecognized-table', 'table-not-found']), body('groups').isArray({ max: 500 }), body('groups.*.externalKey').isString().isLength({ min: 1, max: 200 }), body('groups.*.number').isString().isLength({ min: 1, max: 80 }), body('groups.*.name').isString().isLength({ min: 1, max: 160 }), body('groups.*.state').isString().isLength({ min: 1, max: 100 }), body('groups.*.eligible').isBoolean(), body('groups.*.selectionState').isIn(['selected', 'not-selected', 'unknown']), validate, async (req, res) => {
  const { sourceTabId, tableStatus, groups } = req.body
  const snapshotHash = JSON.stringify(groups)
  const eligible = groups.filter(g => g.eligible).length, selected = groups.filter(g => g.selectionState === 'selected').length, unknown = groups.filter(g => g.eligible && g.selectionState === 'unknown').length
  const snapshot = await GroupSnapshot.create({ userId: req.userId, sourceTabId, tableStatus, groups, totalEligible: eligible, selectedCount: selected, unknownSelectionCount: unknown, snapshotHash })
  const seen = new Set()
  for (const g of groups) { seen.add(g.externalKey); await Group.findOneAndUpdate({ userId: req.userId, sourceTabId, externalKey: g.externalKey }, { $set: { ...g, userId: req.userId, sourceTabId, lastSnapshotId: snapshot.id, lastSeenAt: snapshot.createdAt } }, { upsert: true, new: true, runValidators: true }) }
  await Group.deleteMany({ userId: req.userId, sourceTabId, externalKey: { $nin: [...seen] } })
  res.status(201).json({ snapshot })
})
app.post('/api/groups/prepare', body('sourceTabId').isString().isLength({ min: 1, max: 32 }), body('groups').isArray({ min: 1, max: 100 }), body('groups.*.groupKey').isString().isLength({ min: 1, max: 200 }), body('groups.*.number').isString().isLength({ min: 1, max: 80 }), body('groups.*.name').isString().isLength({ min: 1, max: 160 }), body('targetTime').optional({ nullable: true }).isISO8601(), validate, async (req, res) => {
  const settings = await Settings.findOne({ userId: req.userId })
  if (settings?.targetTime && settings.targetTime <= new Date()) return res.status(400).json({ error: 'Target time must be in the future.' })
  const ids = []
  for (const g of req.body.groups) { const log = await ActivityLog.create({ userId: req.userId, type: 'group-prepared', groupKey: g.groupKey, groupNumber: g.number, groupName: g.name, action: 'Prepared for manual step', status: 'Prepared' }); ids.push(log.id) }
  const preparation = await GroupPreparation.create({ userId: req.userId, sourceTabId: req.body.sourceTabId, groups: req.body.groups, targetTime: req.body.targetTime || null, activityLogIds: ids })
  res.status(201).json({ preparation })
})
app.get('/api/preparations', async (req, res) => {
  const preparations = await GroupPreparation.find({ userId: req.userId }).sort({ createdAt: -1 })
  res.json({ preparations })
})
app.get('/api/activity', query('limit').optional().isInt({ min: 1, max: 200 }), query('before').optional().isISO8601(), validate, async (req, res) => {
  const filter = { userId: req.userId, ...(req.query.before ? { occurredAt: { $lt: new Date(req.query.before) } } : {}) }
  res.json({ logs: await ActivityLog.find(filter).sort({ occurredAt: -1 }).limit(Number(req.query.limit || 50)) })
})
app.delete('/api/activity', async (req, res) => { const result = await ActivityLog.deleteMany({ userId: req.userId }); res.json({ deletedCount: result.deletedCount }) })
app.use(notFound)
app.use(errorHandler)
