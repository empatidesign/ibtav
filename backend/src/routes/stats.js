// Ziyaretçi istatistikleri: çerezsiz sayfa görüntüleme kaydı + admin rapor ucu.
// IP bazlı sayım: ham IP saklanmaz (KVKK), sunucu sırrıyla HMAC'lenmiş kalıcı IP kimliği (ip_hash) tutulur.
// visitor = günlük hash(ip+ua) (oturum benzeri), ip_hash = tekil IP (gün/ay/yıl boyunca aynı).
import { Router } from 'express'
import crypto from 'node:crypto'
import rateLimit from 'express-rate-limit'
import { db } from '../db.js'
import { JWT_SECRET } from '../config.js'
import { requireAuth, requirePerm } from '../auth.js'

db.exec(`
CREATE TABLE IF NOT EXISTS page_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL,
  referrer TEXT DEFAULT '',
  visitor TEXT NOT NULL,
  device TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_pv_created ON page_views(created_at);
`)
const cols = db.prepare('PRAGMA table_info(page_views)').all().map((c) => c.name)
for (const [c, d] of [['ip_hash', "TEXT NOT NULL DEFAULT ''"], ['browser', "TEXT NOT NULL DEFAULT ''"], ['os', "TEXT NOT NULL DEFAULT ''"]]) {
  if (!cols.includes(c)) db.exec(`ALTER TABLE page_views ADD COLUMN ${c} ${d}`)
}
// Eski kayıtlar: IP kimliği yoksa günlük ziyaretçi kodunu kullan, cihaz adlarını tekleştir.
db.exec("UPDATE page_views SET ip_hash = visitor WHERE ip_hash = ''; UPDATE page_views SET device = 'Mobil' WHERE device = 'mobil'; UPDATE page_views SET device = 'Tablet' WHERE device = 'tablet'; UPDATE page_views SET device = 'Masaüstü' WHERE device = 'masaüstü'")
db.exec('CREATE INDEX IF NOT EXISTS idx_pv_ip ON page_views(ip_hash, created_at)')
// Yıllık karşılaştırma için 3 yıl sakla, daha eskisi açılışta silinir.
db.prepare("DELETE FROM page_views WHERE created_at < datetime('now','-1100 days')").run()

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python/i
const insert = db.prepare('INSERT INTO page_views (path, referrer, visitor, device, ip_hash, browser, os) VALUES (?,?,?,?,?,?,?)')
const recent = db.prepare("SELECT 1 FROM page_views WHERE ip_hash = ? AND path = ? AND created_at >= datetime('now','-10 seconds') LIMIT 1")

const browserOf = (ua) => /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Diğer'
const osOf = (ua) => /windows/i.test(ua) ? 'Windows' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /android/i.test(ua) ? 'Android' : /mac os/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Diğer'

export const trackRouter = Router()
// Sahte kayıtla şişirmeyi engelle: IP başına dakikada 60 kayıt + aynı IP/sayfa 10 sn içinde tekrar sayılmaz (yenileme spamı).
trackRouter.use(rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, handler: (req, res) => res.status(204).end() }))
trackRouter.post('/', (req, res) => {
  const ua = req.get('user-agent') || ''
  const path = String(req.body?.path || '').slice(0, 300)
  if (!path.startsWith('/') || !ua || BOT.test(ua)) return res.status(204).end()
  let ref = ''
  try { ref = new URL(req.body?.referrer || '').hostname.slice(0, 120) } catch {}
  if (ref === req.hostname) ref = ''
  const ipHash = crypto.createHmac('sha256', JWT_SECRET).update(String(req.ip)).digest('hex').slice(0, 16)
  if (recent.get(ipHash, path)) return res.status(204).end()
  const day = new Date().toISOString().slice(0, 10)
  const visitor = crypto.createHash('sha256').update(`${day}|${req.ip}|${ua}`).digest('hex').slice(0, 16)
  const device = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobile|android|iphone/i.test(ua) ? 'Mobil' : 'Masaüstü'
  insert.run(path, ref, visitor, device, ipHash, browserOf(ua), osOf(ua))
  res.status(204).end()
})

// Gruplama: yerel saate göre (created_at UTC tutulur).
const GROUPS = {
  hour: "strftime('%Y-%m-%d %H:00', created_at, 'localtime')",
  day: "date(created_at, 'localtime')",
  month: "strftime('%Y-%m', created_at, 'localtime')",
  year: "strftime('%Y', created_at, 'localtime')",
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
// Yerel gün sınırını UTC 'YYYY-MM-DD HH:MM:SS'e çevir (indeks kullanılabilsin).
const toUtc = (d) => d.toISOString().replace('T', ' ').slice(0, 19)
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const statsRouter = Router()
statsRouter.use(requireAuth, requirePerm('stats.view'))
statsRouter.get('/', (req, res) => {
  const today = new Date()
  const from = DATE_RE.test(req.query.from) ? req.query.from : fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29))
  const to = DATE_RE.test(req.query.to) ? req.query.to : fmt(today)
  const start = new Date(`${from}T00:00:00`), end = new Date(`${to}T00:00:00`)
  if (isNaN(start) || isNaN(end) || start > end) return res.status(400).json({ error: 'Geçersiz tarih aralığı' })
  end.setDate(end.getDate() + 1)
  const days = Math.round((end - start) / 86400000)
  let group = GROUPS[req.query.group] ? req.query.group : (days <= 2 ? 'hour' : days <= 92 ? 'day' : 'month')
  if (group === 'hour' && days > 31) group = 'day' // 744+ çubuk okunmaz, ağır
  const path = typeof req.query.path === 'string' && req.query.path.startsWith('/') ? req.query.path.slice(0, 300) : ''

  const where = `WHERE created_at >= ? AND created_at < ?${path ? ' AND path = ?' : ''}`
  const args = [toUtc(start), toUtc(end), ...(path ? [path] : [])]
  const all = (sql) => db.prepare(sql).all(...args)
  const get = (sql) => db.prepare(sql).get(...args)
  // Önceki eşit uzunluktaki dönem (değişim % için)
  const pStart = new Date(start); pStart.setDate(pStart.getDate() - days)
  const prevArgs = [toUtc(pStart), toUtc(start), ...(path ? [path] : [])]
  const totalsSql = `SELECT COUNT(*) views, COUNT(DISTINCT ip_hash) ips, COUNT(DISTINCT visitor) sessions, COUNT(DISTINCT path) pages FROM page_views ${where}`
  const dim = (col, alias, limit = 10) => all(`SELECT ${col} ${alias}, COUNT(*) views, COUNT(DISTINCT ip_hash) ips FROM page_views ${where} GROUP BY ${alias} ORDER BY views DESC LIMIT ${limit}`)

  res.json({
    from, to, group, path,
    totals: get(totalsSql),
    previous: db.prepare(totalsSql).get(...prevArgs),
    // Yeni IP: bu dönemden önce hiç görülmemiş IP sayısı
    newIps: get(`SELECT COUNT(*) n FROM (SELECT DISTINCT ip_hash FROM page_views ${where}) t
      WHERE NOT EXISTS (SELECT 1 FROM page_views p WHERE p.ip_hash = t.ip_hash AND p.created_at < '${toUtc(start)}')`).n,
    series: all(`SELECT ${GROUPS[group]} label, COUNT(*) views, COUNT(DISTINCT ip_hash) ips FROM page_views ${where} GROUP BY label ORDER BY label`),
    pages: dim('path', 'path', 50),
    referrers: dim("CASE referrer WHEN '' THEN 'Doğrudan' ELSE referrer END", 'source'),
    devices: dim('device', 'device'),
    browsers: dim("CASE browser WHEN '' THEN 'Bilinmiyor' ELSE browser END", 'browser'),
    os: dim("CASE os WHEN '' THEN 'Bilinmiyor' ELSE os END", 'os'),
    hours: all(`SELECT CAST(strftime('%H', created_at, 'localtime') AS INTEGER) hour, COUNT(*) views FROM page_views ${where} GROUP BY hour ORDER BY hour`),
    weekdays: all(`SELECT CAST(strftime('%w', created_at, 'localtime') AS INTEGER) wd, COUNT(*) views FROM page_views ${where} GROUP BY wd ORDER BY wd`),
    // IP bazlı: en aktif IP kimlikleri (anonim kısa kod), görüntüleme ve ziyaret ettiği farklı sayfa sayısı
    topIps: all(`SELECT ip_hash ip, COUNT(*) views, COUNT(DISTINCT path) pages, MIN(created_at) first, MAX(created_at) last FROM page_views ${where} AND ip_hash <> '' GROUP BY ip_hash ORDER BY views DESC LIMIT 20`),
  })
})
