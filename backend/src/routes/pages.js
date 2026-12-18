// Sayfa türleri ve sayfalar (nav gruplarındaki her bir alt sayfa).
import { Router } from 'express'
import { db, logAudit } from '../db.js'
import { requireAuth, guardModule } from '../auth.js'
import { crudRouter } from '../crud.js'

export const pageTypesRouter = Router()
pageTypesRouter.use(requireAuth, guardModule('page_types'))
pageTypesRouter.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM page_types ORDER BY id').all()
  res.json(rows.map((r) => ({ ...r, fields_json: JSON.parse(r.fields_json) })))
})
pageTypesRouter.get('/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM page_types WHERE id = ?').get(req.params.id)
  if (!r) return res.status(404).json({ error: 'Bulunamadı' })
  res.json({ ...r, fields_json: JSON.parse(r.fields_json) })
})
pageTypesRouter.post('/', (req, res) => {
  const { key, label, fields } = req.body || {}
  if (!key || !label) return res.status(400).json({ error: 'key ve label gerekli' })
  try {
    const r = db.prepare('INSERT INTO page_types (key, label, fields_json) VALUES (?,?,?)')
      .run(key, label, JSON.stringify(fields || []))
    logAudit(req.user.email, 'create', 'page_types', r.lastInsertRowid)
    res.status(201).json({ id: r.lastInsertRowid, key, label, fields })
  } catch (e) {
    res.status(400).json({ error: e.message.includes('UNIQUE') ? 'Bu anahtar zaten var' : 'Oluşturulamadı' })
  }
})
pageTypesRouter.put('/:id', (req, res) => {
  const { label, fields } = req.body || {}
  const r = db.prepare('UPDATE page_types SET label = COALESCE(?, label), fields_json = COALESCE(?, fields_json) WHERE id = ?')
    .run(label, fields ? JSON.stringify(fields) : null, req.params.id)
  if (r.changes === 0) return res.status(404).json({ error: 'Bulunamadı' })
  logAudit(req.user.email, 'update', 'page_types', req.params.id)
  res.json({ ok: true })
})
pageTypesRouter.delete('/:id', (req, res) => {
  const inUse = db.prepare('SELECT COUNT(*) c FROM pages WHERE page_type_id = ?').get(req.params.id).c
  if (inUse > 0) return res.status(400).json({ error: `Bu tür ${inUse} sayfada kullanılıyor, önce onları değiştirin` })
  const r = db.prepare('DELETE FROM page_types WHERE id = ?').run(req.params.id)
  if (r.changes === 0) return res.status(404).json({ error: 'Bulunamadı' })
  logAudit(req.user.email, 'delete', 'page_types', req.params.id)
  res.status(204).end()
})

export const pagesRouter = Router()
pagesRouter.use(requireAuth, guardModule('pages'))
const base = crudRouter({ table: 'pages', jsonFields: ['body_json', 'data_json', 'gallery_json', 'translations_json'], orderBy: 'group_key, sort_order, id',
  beforeSave: (body) => ({ ...body, updated_at: new Date().toISOString() }) })
pagesRouter.use('/', base)
