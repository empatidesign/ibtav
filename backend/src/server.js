// İBTAV admin backend — Express API giriş noktası.
import { translateAll, translateSettings } from './autoTranslate.js'
import { readFileSync } from 'node:fs'
import { TRANSLATABLE } from './i18n.js'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import path from 'node:path'
import { PORT, UPLOADS_DIR, CORS_ORIGINS, NODE_ENV } from './config.js'
import { auditCtx } from './db.js' // şemayı garanti et (yan etki: tabloları oluşturur)

import { authRouter, usersRouter, rolesRouter } from './routes/auth.js'
import { pagesRouter, pageTypesRouter } from './routes/pages.js'
import { newsRouter } from './routes/news.js'
import { bannersRouter, popupsRouter, homeSectionsRouter, navRouter, worksRouter, categoriesRouter, artifactsRouter } from './routes/content.js'
import { settingsRouter } from './routes/settings.js'
import { mediaRouter, contactRouter } from './routes/media-contact.js'
import { auditRouter } from './routes/audit.js'
import { publicRouter } from './routes/public.js'
import { seoRouter } from './routes/seo.js'
import { renderRouter } from './routes/render.js'
import { trackRouter, statsRouter } from './routes/stats.js'
import { eventsRouter, albumsRouter, documentsRouter, peopleRouter } from './routes/extra.js'

const app = express()
app.disable('x-powered-by')
// Güvenlik: TRUST_PROXY=1 yalnızca gerçekten bir ters proxy (nginx vb.) arkasında
// çalışıyorsa ayarlanmalı. Aksi halde X-Forwarded-For istemci tarafından
// serbestçe sahtelenebilir ve rate-limit/login brute-force korumasını tamamen
// etkisiz hale getirir (bu proje için şu an bir reverse proxy config'i bulunamadı,
// bu yüzden varsayılan kapalı/false).
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
// Güvenlik header'ları (CSP, HSTS, X-Frame-Options, X-Content-Type-Options vb.).
// Admin SPA kendi inline script'ini kullanmıyor (Vite build edilmiş modül dosyaları),
// bu yüzden varsayılan sıkı CSP ile çalışır; gerekirse ileride genişletilir.
app.use(helmet({
  contentSecurityPolicy: { directives: { frameSrc: ["https://www.youtube-nocookie.com", "https://www.google.com"], imgSrc: ["'self'", "data:", "https:"] } },
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // /uploads görsellerinin admin'den farklı origin'den çekilebilmesi için
}))
// CORS: CORS_ORIGINS tanımlıysa yalnızca o origin'lere izin ver (prod).
// Tanımsızsa (geliştirme) tüm origin'lere izin ver.
app.use(cors(CORS_ORIGINS.length ? { origin: CORS_ORIGINS } : {}))
app.use(express.json({ limit: '2mb' }))
app.use((req, res, next) => auditCtx.run(req, next))
// Yüklenen dosya adları içerik değişince değişir (nanoid), bu yüzden uzun süreli immutable cache güvenli.
// Görseller sandbox CSP ile servis edilir (tarayıcıda doküman olarak açılsa bile script çalışamaz).
app.use('/uploads', express.static(UPLOADS_DIR, {
  dotfiles: 'deny', index: false, maxAge: '365d', immutable: true,
  setHeaders: (res, filePath) => {
    res.setHeader('Content-Disposition', 'inline')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    // PDF'ler tarayıcının yerleşik görüntüleyicisinde açılsın (sandbox CSP onu engeller); diğer her şey sandbox'lı.
    if (!filePath.endsWith('.pdf')) res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox")
  },
}))

// Genel API için orta sertlikte hız sınırlama; login ve contact daha sıkı korunuyor (ilgili router'larda).
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false, skip: (req) => !!req.headers.authorization || (req.method === 'GET' && req.path.startsWith('/public/')) || req.path === '/track' }))
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false }))
app.use(['/api/auth/forgot', '/api/auth/reset'], rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { error: 'Çok fazla deneme. 15 dakika sonra tekrar deneyin.' } }))

// --- Admin API (JWT gerekli; her router kendi rol kontrolünü yapar) ---
app.use('/api/auth', authRouter)
app.use('/api/users', usersRouter)
app.use('/api/roles', rolesRouter)
app.use('/api/pages', pagesRouter)
app.use('/api/page-types', pageTypesRouter)
app.use('/api/news', newsRouter)
app.use('/api/banners', bannersRouter)
app.use('/api/popups', popupsRouter)
app.use('/api/home-sections', homeSectionsRouter)
app.use('/api/nav', navRouter)
app.use('/api/works', worksRouter)
app.use('/api/events', eventsRouter)
app.use('/api/albums', albumsRouter)
app.use('/api/documents', documentsRouter)
app.use('/api/people', peopleRouter)
app.use('/api/categories', categoriesRouter)
app.use('/api/artifacts', artifactsRouter)
app.use('/api/settings', settingsRouter)
app.use('/api/media', mediaRouter)
app.use('/api/contact-messages', contactRouter)
app.use('/api/audit', auditRouter)

// --- Public API (kimlik doğrulama yok; frontend ve bot'lar tüketir) ---
app.use('/api/public', publicRouter)
app.use('/api/track', trackRouter)
app.use('/api/stats', statsRouter)
app.use('/', seoRouter) // /robots.txt, /llms.txt, /sitemap.xml kök yoldan servis edilir

app.get('/api/health', (req, res) => res.json({ ok: true }))
app.use(renderRouter) // prod: frontend/dist + bot'lar için sunucu taraflı meta/JSON-LD (dist yoksa pasif)

app.use((req, res) => res.status(404).json({ error: 'Bulunamadı' }))
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err)
  // Güvenlik: iç hata mesajları (stack, SQL, dosya yolu vb.) istemciye sızdırılmaz.
  // Beklenen/işlenmiş hatalar (status < 500) genelde zararsız validasyon mesajlarıdır, onlar iletilir.
  const status = err.status || (err.name === 'MulterError' ? 400 : 500)
  if (err.code === 'LIMIT_FILE_SIZE') err.message = 'Dosya çok büyük (en fazla 15 MB)'
  if (err.code === 'LIMIT_FILE_COUNT') err.message = 'Tek seferde en fazla 30 dosya yüklenebilir'
  const message = status < 500 ? (err.message || 'İstek işlenemedi') : 'Sunucu hatası'
  res.status(status).json({ error: message })
})

app.listen(PORT, () => {
  console.log(`İBTAV backend http://localhost:${PORT} üzerinde çalışıyor (env: ${NODE_ENV})`)
  setTimeout(() => translateAll(TRANSLATABLE), 3000)
  setTimeout(() => translateSettings(JSON.parse(readFileSync(new URL('./ui-strings.json', import.meta.url), 'utf8'))), 5000)
})
