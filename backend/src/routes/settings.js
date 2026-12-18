// site_settings: key-value JSON deposu (site, seo, contactForm, mail vb.)
// 'mail' (SMTP) sadece admin rolüne açık. Şifre GET'te maskelenir, PUT'ta boş gelirse eskisi korunur.
import { Router } from 'express'
import { readFileSync } from 'node:fs'
import { db, logAudit } from '../db.js'
import { requireAuth, guardModule } from '../auth.js'
import { PRIVATE_SETTING_KEYS, mailConfig, sendMail } from '../mailer.js'

export const settingsRouter = Router()
settingsRouter.use(requireAuth, guardModule('settings'))

const isAdmin = (req) => req.user.role === 'admin'
const mask = (key, v) => (key === 'mail' && v ? { ...v, pass: '', hasPass: !!v.pass } : v)

settingsRouter.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM site_settings').all()
  const out = {}
  for (const r of rows) {
    if (PRIVATE_SETTING_KEYS.has(r.key)) continue
    try { out[r.key] = JSON.parse(r.value_json) } catch { out[r.key] = null }
  }
  res.json(out)
})

settingsRouter.post('/mail/test', async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'Yetkiniz yok' })
  try {
    await sendMail({ to: req.user.email, subject: 'İBTAV SMTP testi', text: 'SMTP ayarlarınız çalışıyor.' })
    res.json({ ok: true, to: req.user.email })
  } catch (e) { res.status(400).json({ error: `Gönderilemedi: ${e.message}` }) }
})

// Arayüz metinleri: kaynak liste (ui-strings.json) + kayıtlı çeviriler (ui_i18n).
settingsRouter.get('/ui-strings', (req, res) => {
  const strings = JSON.parse(readFileSync(new URL('../ui-strings.json', import.meta.url), 'utf8'))
  const row = db.prepare("SELECT value_json FROM site_settings WHERE key = 'ui_i18n'").get()
  let dict = {}
  try { dict = JSON.parse(row?.value_json || '{}') || {} } catch {}
  res.json({ strings, dict })
})

settingsRouter.get('/:key', (req, res) => {
  if (PRIVATE_SETTING_KEYS.has(req.params.key) && !isAdmin(req)) return res.status(403).json({ error: 'Yetkiniz yok' })
  const row = db.prepare('SELECT * FROM site_settings WHERE key = ?').get(req.params.key)
  if (!row) return res.status(404).json({ error: 'Bulunamadı' })
  res.json(mask(req.params.key, JSON.parse(row.value_json)))
})

settingsRouter.put('/:key', (req, res) => {
  const key = req.params.key
  if (PRIVATE_SETTING_KEYS.has(key) && !isAdmin(req)) return res.status(403).json({ error: 'Yetkiniz yok' })
  let body = req.body ?? null
  if (key === 'mail' && body) {
    const { hasPass, ...rest } = body
    body = { ...rest, pass: rest.pass || mailConfig().pass || '' }
  }
  db.prepare('INSERT INTO site_settings (key, value_json) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json')
    .run(key, JSON.stringify(body))
  logAudit(req.user.email, 'update', 'site_settings', key)
  res.json(mask(key, body))
})
