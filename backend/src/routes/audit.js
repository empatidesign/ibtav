import { Router } from 'express'
import { db } from '../db.js'
import { requireAuth, requirePerm } from '../auth.js'

export const auditRouter = Router()
auditRouter.use(requireAuth, requirePerm('audit.view'))

// GET /api/audit?user=&action=&entity=&from=YYYY-MM-DD&to=YYYY-MM-DD&q=&page=1&limit=100
auditRouter.get('/', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500)
  const page = Math.max(Number(req.query.page) || 1, 1)
  const where = []
  const args = []
  const { user, action, entity, from, to, q } = req.query
  if (user) { where.push('a.user_email = ?'); args.push(String(user)) }
  if (action) { where.push('a.action = ?'); args.push(String(action)) }
  if (entity) { where.push('a.entity = ?'); args.push(String(entity)) }
  if (from) { where.push("a.created_at >= ?"); args.push(`${from} 00:00:00`) }
  if (to) { where.push("a.created_at <= ?"); args.push(`${to} 23:59:59`) }
  if (q) { where.push('(a.entity_id LIKE ? OR a.details LIKE ? OR a.ip LIKE ?)'); const l = `%${q}%`; args.push(l, l, l) }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const total = db.prepare(`SELECT COUNT(*) n FROM audit_log a ${w}`).get(...args).n
  const rows = db.prepare(
    `SELECT a.*, u.name AS user_name, u.role AS user_role FROM audit_log a
     LEFT JOIN users u ON u.email = a.user_email ${w}
     ORDER BY a.id DESC LIMIT ? OFFSET ?`
  ).all(...args, limit, (page - 1) * limit)
  const facet = (col) => db.prepare(`SELECT ${col} v, COUNT(*) n FROM audit_log GROUP BY ${col} ORDER BY n DESC`).all()
  res.json({ rows, total, page, limit, facets: { users: facet('user_email'), actions: facet('action'), entities: facet('entity') } })
})
