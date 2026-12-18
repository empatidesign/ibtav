// Basit tablolar için tekrar eden CRUD mantığını tek yerde toplayan yardımcı.
// JSON alanları otomatik parse/stringify edilir.
import { Router } from 'express'
import { db, logAudit } from './db.js'
import { TRANSLATABLE } from './i18n.js'
import { queueTranslate } from './autoTranslate.js'

/**
 * @param {object} opts
 * @param {string} opts.table - tablo adı
 * @param {string[]} opts.jsonFields - JSON.stringify/parse edilecek sütunlar
 * @param {string} opts.orderBy - varsayılan sıralama ifadesi
 * @param {(body:object)=>object} [opts.beforeSave] - kaydetmeden önce body'yi dönüştür
 */
export function crudRouter({ table, jsonFields = [], orderBy = 'id', beforeSave }) {
  const router = Router()

  // Güvenlik: req.body anahtarları (kolon adları) doğrudan SQL'e enjekte ediliyordu.
  // PRAGMA table_info ile gerçek şema kolonlarını okuyup whitelist oluşturuyoruz;
  // whitelist dışı herhangi bir anahtar (örn. "title = (SELECT password_hash ...)")
  // isteği 400 ile reddedilir. Tablo adı da zaten sabit kod içinde tanımlı (kullanıcı girdisi değil).
  const allowedColumns = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name))
  const COLUMN_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/

  function sanitizeColumns(body) {
    const cols = Object.keys(body)
    for (const c of cols) {
      if (!COLUMN_NAME_RE.test(c) || !allowedColumns.has(c) || c === 'id') {
        return { error: `Geçersiz alan adı: ${c}` }
      }
    }
    return { cols }
  }

  function parseRow(row) {
    if (!row) return row
    const out = { ...row }
    for (const f of jsonFields) {
      try { out[f] = JSON.parse(row[f]) } catch { out[f] = row[f] }
    }
    return out
  }

  // better-sqlite3 boolean bind edemiyor ("SQLite3 can only bind numbers,
  // strings, bigints, buffers, and null") — checkbox alanları (active, visible
  // vb.) true/false gönderdiğinde burada 1/0'a çevrilir.
  function toBindValue(v) {
    if (typeof v === 'boolean') return v ? 1 : 0
    return v
  }

  router.get('/', (req, res) => {
    const rows = db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all()
    res.json(rows.map(parseRow))
  })

  // Toplu işlem: { ids:[], action:'delete' } veya { ids:[], action:'set', field, value }
  router.post('/bulk', (req, res) => {
    const { ids, action, field, value } = req.body || {}
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ error: 'ids gerekli' })
    if (ids.length > 500 || !ids.every((x) => Number.isInteger(Number(x)))) return res.status(400).json({ error: 'Geçersiz ids' })
    const marks = ids.map(() => '?').join(',')
    if (action === 'delete') {
      const r = db.prepare(`DELETE FROM ${table} WHERE id IN (${marks})`).run(...ids)
      logAudit(req.user?.email || 'system', 'bulk_delete', table, ids.join(','), { count: r.changes })
      return res.json({ changed: r.changes })
    }
    if (action === 'set') {
      if (!COLUMN_NAME_RE.test(field) || !allowedColumns.has(field) || field === 'id') return res.status(400).json({ error: 'Geçersiz alan' })
      const r = db.prepare(`UPDATE ${table} SET ${field} = ? WHERE id IN (${marks})`).run(toBindValue(value), ...ids)
      logAudit(req.user?.email || 'system', 'bulk_update', table, ids.join(','), { count: r.changes, changes: [{ field, to: short(value) }] })
      return res.json({ changed: r.changes })
    }
    res.status(400).json({ error: 'Geçersiz işlem' })
  })

  // Sürükle-bırak sıralama: { ids:[...] } sırasına göre sort_order = 0..n
  router.post('/reorder', (req, res) => {
    const { ids } = req.body || {}
    if (!allowedColumns.has('sort_order')) return res.status(400).json({ error: 'Bu tablo sıralanamaz' })
    if (!Array.isArray(ids) || ids.length > 2000) return res.status(400).json({ error: 'ids gerekli' })
    const st = db.prepare(`UPDATE ${table} SET sort_order = ? WHERE id = ?`)
    db.transaction(() => ids.forEach((id, i) => st.run(i, id)))()
    logAudit(req.user?.email || 'system', 'reorder', table, '', { count: ids.length })
    res.json({ ok: true })
  })

  router.get('/:id', (req, res) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)
    if (!row) return res.status(404).json({ error: 'Bulunamadı' })
    res.json(parseRow(row))
  })

  router.post('/', (req, res) => {
    let body = { ...req.body }
    if (beforeSave) try { body = beforeSave(body) } catch (e) { return res.status(400).json({ error: e.message }) }
    const check = sanitizeColumns(body)
    if (check.error) return res.status(400).json({ error: check.error })
    const cols = check.cols
    const values = cols.map((c) => jsonFields.includes(c) ? JSON.stringify(body[c]) : toBindValue(body[c]))
    const placeholders = cols.map(() => '?').join(',')
    try {
      const r = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`).run(...values)
      logAudit(req.user?.email || 'system', 'create', table, r.lastInsertRowid, { title: titleOf(body) })
      queueTranslate(table, r.lastInsertRowid, TRANSLATABLE[table])
      res.status(201).json(parseRow(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(r.lastInsertRowid)))
    } catch (e) {
      res.status(400).json({ error: e.message?.includes('UNIQUE') ? 'Bu değer (örn. slug) zaten kullanılıyor' : 'Kayıt oluşturulamadı' })
    }
  })

  router.put('/:id', (req, res) => {
    let body = { ...req.body, id: Number(req.params.id) }
    if (beforeSave) try { body = beforeSave(body) } catch (e) { return res.status(400).json({ error: e.message }) }
    delete body.id
    const check = sanitizeColumns(body)
    if (check.error) return res.status(400).json({ error: check.error })
    const cols = check.cols
    if (cols.length === 0) return res.status(400).json({ error: 'Boş gövde' })
    const values = cols.map((c) => jsonFields.includes(c) ? JSON.stringify(body[c]) : toBindValue(body[c]))
    const setClause = cols.map((c) => `${c} = ?`).join(',')
    const before = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)
    try {
      const r = db.prepare(`UPDATE ${table} SET ${setClause} WHERE id = ?`).run(...values, req.params.id)
      if (r.changes === 0) return res.status(404).json({ error: 'Bulunamadı' })
      const changes = before ? diffRow(before, cols, values) : []
      logAudit(req.user?.email || 'system', 'update', table, req.params.id, { title: titleOf(before || body), changes })
      queueTranslate(table, Number(req.params.id), TRANSLATABLE[table])
      res.json(parseRow(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)))
    } catch (e) {
      res.status(400).json({ error: e.message?.includes('UNIQUE') ? 'Bu değer (örn. slug) zaten kullanılıyor' : 'Güncellenemedi' })
    }
  })

  router.delete('/:id', (req, res) => {
    const before = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)
    const r = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id)
    if (r.changes === 0) return res.status(404).json({ error: 'Bulunamadı' })
    logAudit(req.user?.email || 'system', 'delete', table, req.params.id, { title: titleOf(before) })
    res.status(204).end()
  })

  return router
}

// --- Audit detay yardımcıları ---
const short = (v) => { const t = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v); return t.length > 120 ? t.slice(0, 120) + '…' : t }
function titleOf(row) {
  if (!row) return ''
  return short(row.title || row.label || row.name || row.question || row.slug || row.key || '')
}
function diffRow(before, cols, values) {
  const out = []
  cols.forEach((c, i) => {
    const a = before[c] == null ? '' : String(before[c])
    const b = values[i] == null ? '' : String(values[i])
    if (a !== b && !['updated_at'].includes(c)) out.push({ field: c, from: short(a), to: short(b) })
  })
  return out.slice(0, 30)
}
