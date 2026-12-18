// Medya yükleme (multer) ve iletişim mesajları (herkese açık POST, admin'e açık liste).
import { Router } from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { nanoid } from 'nanoid'
import sharp from 'sharp'
import { db, logAudit } from '../db.js'
import { requireAuth, guardModule } from '../auth.js'
import { UPLOADS_DIR } from '../config.js'

fs.mkdirSync(UPLOADS_DIR, { recursive: true })

// Güvenlik: .svg kasıtlı olarak izin listesinden çıkarıldı. SVG dosyaları <script>
// içerebilir ve tarayıcı tarafından aynı origin'den (kimlik doğrulamalı admin oturumuyla
// aynı cookie/localStorage alanında) açıldığında stored XSS'e dönüşür. Raster/webp
// formatları (jpg/png/webp/gif) bu riski taşımaz.
const ALLOWED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'])
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
const SHARP_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'heif'])
const MAX_FILES = 30
const MAX_DIM = 2560 // en uzun kenar; daha büyükler küçültülür
const THUMB = 480

// Dosyalar diske ham haliyle hiç yazılmaz: bellekte sharp ile çözülüp yeniden kodlanır.
// Bu, gerçek görsel olmayan (polyglot/sahte uzantı) dosyaları reddeder, EXIF/GPS
// metaverisini siler, piksel bombalarını (limitInputPixels) engeller.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: MAX_FILES, fields: 10 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (!ALLOWED.has(ext) || !ALLOWED_MIME.has(file.mimetype)) {
      const err = new Error(`Desteklenmeyen dosya türü: ${file.originalname}`)
      err.status = 400
      return cb(err)
    }
    cb(null, true)
  },
})

async function processImage(buf) {
  const meta = await sharp(buf, { limitInputPixels: 50_000_000 }).metadata()
  if (!SHARP_FORMATS.has(meta.format)) throw Object.assign(new Error('Geçersiz görsel'), { status: 400 })
  const animated = (meta.pages || 1) > 1
  const base = nanoid(12)
  const pipe = () => sharp(buf, { animated, limitInputPixels: 50_000_000 }).rotate()
  const main = await pipe().resize({ width: MAX_DIM, height: MAX_DIM, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 86, effort: 5, smartSubsample: true }).toBuffer({ resolveWithObject: true })
  await fs.promises.writeFile(path.join(UPLOADS_DIR, `${base}.webp`), main.data)
  await fs.promises.writeFile(path.join(UPLOADS_DIR, `${base}-sm.webp`),
    await pipe().resize({ width: THUMB, height: THUMB, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78, smartSubsample: true }).toBuffer())
  return { filename: `${base}.webp`, width: main.info.width, height: animated ? main.info.pageHeight || main.info.height : main.info.height, size: main.info.size }
}

export const mediaRouter = Router()
mediaRouter.use(requireAuth, guardModule('media'))

mediaRouter.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM media ORDER BY id DESC').all())
})

// Tekli ('file') ve toplu ('files') yükleme. Her dosya bağımsız işlenir, hatalılar raporlanır.
mediaRouter.post('/', upload.fields([{ name: 'file', maxCount: 1 }, { name: 'files', maxCount: MAX_FILES }]), async (req, res, next) => {
  const files = [...(req.files?.file || []), ...(req.files?.files || [])]
  if (!files.length) return res.status(400).json({ error: 'Dosya gerekli' })
  const alt = String(req.body?.alt || '').slice(0, 300)
  const ins = db.prepare('INSERT INTO media (filename, url, alt, width, height, size) VALUES (?,?,?,?,?,?)')
  const items = []; const errors = []
  for (const f of files) {
    try {
      const r = await processImage(f.buffer)
      const url = `/uploads/${r.filename}`
      const row = ins.run(r.filename, url, alt, r.width, r.height, r.size)
      logAudit(req.user.email, 'upload', 'media', row.lastInsertRowid)
      items.push({ id: row.lastInsertRowid, url, thumb: url.replace(/\.webp$/, '-sm.webp'), alt, ...r })
    } catch (e) {
      errors.push({ name: f.originalname, error: e.status ? e.message : 'Görsel işlenemedi' })
    }
  }
  if (!items.length) return res.status(400).json({ error: errors.map((e) => `${e.name}: ${e.error}`).join(', '), errors })
  // Geriye dönük uyumluluk: tekli yüklemede ilk öğenin alanları kökte de döner.
  res.status(201).json({ ...items[0], items, errors })
})

mediaRouter.delete('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id)
  if (!row) return res.status(404).json({ error: 'Bulunamadı' })
  const safe = path.basename(row.filename)
  for (const f of [safe, safe.replace(/\.webp$/, '-sm.webp')]) { try { fs.unlinkSync(path.join(UPLOADS_DIR, f)) } catch {} }
  db.prepare('DELETE FROM media WHERE id = ?').run(req.params.id)
  logAudit(req.user.email, 'delete', 'media', req.params.id)
  res.status(204).end()
})

// --- İletişim mesajları ---
export const contactRouter = Router()

// Herkese açık: ziyaretçi formu gönderir.
const contactLimiter = new Map() // basit bellek içi rate-limit: ip -> zaman damgaları
function tooMany(ip) {
  const now = Date.now()
  const arr = (contactLimiter.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000)
  arr.push(now)
  contactLimiter.set(ip, arr)
  // bellek sızıntısını önle: map büyürse süresi geçmiş IP'leri temizle
  if (contactLimiter.size > 5000) for (const [k, v] of contactLimiter) if (!v.some((t) => now - t < 10 * 60 * 1000)) contactLimiter.delete(k)
  return arr.length > 5
}

contactRouter.post('/', (req, res) => {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown'
  if (tooMany(ip)) return res.status(429).json({ error: 'Çok fazla deneme, lütfen daha sonra tekrar deneyin' })
  const { name, email, topic, message, source, website, t } = req.body || {}
  // Bot koruması: gizli honeypot alanı doluysa ya da form insanüstü hızda (<3 sn) gönderildiyse
  // sessizce "başarılı" dön (bot neyin yakalandığını öğrenmesin), kaydetme.
  if (website || !(Number(t) >= 3000)) return res.status(201).json({ ok: true })
  if (!name || !email || !message) return res.status(400).json({ error: 'Ad, e-posta ve mesaj gerekli' })
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') return res.status(400).json({ error: 'Geçersiz veri' })
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email.trim())) return res.status(400).json({ error: 'Geçersiz e-posta' })
  if (String(message).length > 5000) return res.status(400).json({ error: 'Mesaj çok uzun' })
  const r = db.prepare('INSERT INTO contact_messages (name, email, topic, message, source) VALUES (?,?,?,?,?)')
    .run(String(name).slice(0, 200), String(email).slice(0, 200), String(topic || 'Genel').slice(0, 100), String(message), String(source || 'contact').slice(0, 50))
  res.status(201).json({ id: r.lastInsertRowid, ok: true })
})

contactRouter.use(requireAuth, guardModule('messages'))
contactRouter.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all())
})
contactRouter.put('/:id/read', (req, res) => {
  db.prepare('UPDATE contact_messages SET read = 1 WHERE id = ?').run(req.params.id)
  res.json({ ok: true })
})
contactRouter.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM contact_messages WHERE id = ?').run(req.params.id)
  if (r.changes === 0) return res.status(404).json({ error: 'Bulunamadı' })
  res.status(204).end()
})
