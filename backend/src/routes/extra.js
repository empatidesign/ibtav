// Etkinlikler, foto/video galeri, belgeler (PDF) ve kurul üyeleri: admin CRUD + PDF yükleme.
import { Router } from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { nanoid } from 'nanoid'
import { requireAuth, guardModule } from '../auth.js'
import { crudRouter } from '../crud.js'
import { db, logAudit } from '../db.js'
import { UPLOADS_DIR } from '../config.js'

const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i
const STATUSES = ['draft', 'published']
const slugify = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90)

// Slug benzersiz olmalı: çakışırsa -2, -3 ... eklenir.
function uniqueSlug(table, b, from) {
  const base = slugify(b.slug || from) || table
  let s = base; let i = 2
  while (db.prepare(`SELECT 1 FROM ${table} WHERE slug = ? AND id != ?`).get(s, Number(b.id) || 0)) s = `${base}-${i++}`
  return s
}
const url = (v, label) => {
  const u = String(v || '').trim()
  if (u && !SAFE_URL.test(u)) throw new Error(`Geçersiz ${label}: http(s):// veya / ile başlamalı`)
  return u
}
const status = (v) => (STATUSES.includes(v) ? v : 'draft')

function guarded(perm, opts) {
  const r = Router()
  r.use(requireAuth, guardModule(perm))
  r.use('/', crudRouter(opts))
  return r
}

export const eventsRouter = guarded('events', {
  table: 'events', jsonFields: ['translations_json'], orderBy: 'starts_at DESC, id DESC',
  beforeSave: (b) => {
    if (!String(b.title || '').trim()) throw new Error('Başlık zorunlu')
    if (!b.starts_at) throw new Error('Başlangıç tarihi zorunlu')
    if (b.ends_at && b.ends_at < b.starts_at) throw new Error('Bitiş, başlangıçtan önce olamaz')
    return { ...b, slug: uniqueSlug('events', b, b.title), status: status(b.status), register_url: url(b.register_url, 'kayıt adresi'), img: url(b.img, 'görsel') }
  },
})

export const albumsRouter = guarded('albums', {
  table: 'albums', jsonFields: ['images_json', 'translations_json'], orderBy: 'sort_order, date DESC, id DESC',
  beforeSave: (b) => {
    if (!String(b.title || '').trim()) throw new Error('Başlık zorunlu')
    const kind = b.kind === 'video' ? 'video' : 'photo'
    const video_url = url(b.video_url, 'video adresi')
    if (kind === 'video' && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(video_url)) throw new Error('Video için YouTube veya Vimeo adresi girin')
    const images = Array.isArray(b.images_json) ? b.images_json.filter((x) => typeof x === 'string' && SAFE_URL.test(x)) : []
    if (kind === 'photo' && !images.length) throw new Error('Albüme en az bir fotoğraf ekleyin')
    return { ...b, kind, video_url, images_json: images, cover: url(b.cover || images[0] || '', 'kapak'), slug: uniqueSlug('albums', b, b.title), status: status(b.status) }
  },
})

export const peopleRouter = guarded('people', {
  table: 'people', jsonFields: ['translations_json'], orderBy: 'sort_order, board, id',
  beforeSave: (b) => {
    if (!String(b.name || '').trim()) throw new Error('Ad soyad zorunlu')
    return { ...b, photo: url(b.photo, 'fotoğraf'), active: b.active ? 1 : 0 }
  },
})

// --- Belgeler: PDF yükleme. Sadece gerçek PDF (%PDF- imzası) kabul edilir, rastgele adla kaydedilir. ---
const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() !== '.pdf' || file.mimetype !== 'application/pdf') {
      return cb(Object.assign(new Error('Sadece PDF yüklenebilir'), { status: 400 }))
    }
    cb(null, true)
  },
})
const DOCS_DIR = path.join(UPLOADS_DIR, 'docs')
fs.mkdirSync(DOCS_DIR, { recursive: true })

export const documentsRouter = Router()
documentsRouter.use(requireAuth, guardModule('documents'))
documentsRouter.post('/upload', pdfUpload.single('file'), async (req, res, next) => {
  try {
    const f = req.file
    if (!f) return res.status(400).json({ error: 'Dosya gerekli' })
    if (f.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') return res.status(400).json({ error: 'Geçersiz PDF dosyası' })
    const name = `${nanoid(14)}.pdf`
    await fs.promises.writeFile(path.join(DOCS_DIR, name), f.buffer)
    logAudit(req.user.email, 'upload', 'documents', name)
    res.json({ url: `/uploads/docs/${name}`, size: f.size })
  } catch (e) { next(e) }
})
documentsRouter.use('/', crudRouter({
  table: 'documents', jsonFields: ['translations_json'], orderBy: 'sort_order, year DESC, id',
  beforeSave: (b) => {
    if (!String(b.title || '').trim()) throw new Error('Başlık zorunlu')
    const file = String(b.file_url || '')
    if (!/^\/uploads\/docs\/[A-Za-z0-9_-]{14}\.pdf$/.test(file) && !/^https:\/\//i.test(file)) throw new Error('PDF yükleyin veya https:// ile başlayan adres girin')
    let size = 0
    if (file.startsWith('/uploads/docs/')) { try { size = fs.statSync(path.join(DOCS_DIR, path.basename(file))).size } catch { throw new Error('PDF dosyası bulunamadı') } }
    return { ...b, file_url: file, status: status(b.status), file_size: size }
  },
}))
