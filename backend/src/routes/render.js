import { canonicalPath, localPath } from '../slugs.js'
// Production: frontend/dist'i servis eder ve her HTML isteğinde rota bazlı meta, OG, canonical, JSON-LD
// ve <noscript> metin özetini sunucu tarafında enjekte eder. JS çalıştırmayan arama/AI bot'ları (GPTBot,
// PerplexityBot, sosyal önizleme vb.) böylece içeriği görür. dist yoksa (dev) hiçbir şey yapmaz.
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from '../config.js'
import { getSetting, baseUrl, esc, strip, resolveRoute, organizationLd } from '../seo-meta.js'

const DIST = path.resolve(process.env.FRONTEND_DIST || path.join(ROOT, '..', 'frontend', 'dist'))
export const renderRouter = express.Router()

if (fs.existsSync(path.join(DIST, 'index.html'))) {
  const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
  renderRouter.use('/assets', express.static(path.join(DIST, 'assets'), { maxAge: '365d', immutable: true, index: false }))
  renderRouter.use(express.static(DIST, { index: false, maxAge: '1d' }))
  renderRouter.get(/^\/(?!api\/|uploads\/).*/, (req, res) => {
    const seo = getSetting('seo'), site = getSetting('site')
    const base = baseUrl(req, seo)
    const cp = canonicalPath(req.path)
    const r = resolveRoute(cp.path, base)
    const alt = (l) => base + localPath(l, cp.path)
    const notFound = r.status === 404
    const title = r.title ? (seo.titleTemplate || '%s').replace('%s', r.title) : (notFound ? 'Sayfa bulunamadı' : seo.defaultTitle || site.name || '')
    const desc = strip(r.description || seo.defaultDescription || '').slice(0, 300)
    const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : base + (u.startsWith('/') ? u : `/${u}`))
    const img = abs(r.image || seo.ogImage)
    const url = /^https?:/.test(r.canonical || '') ? r.canonical : base + req.path.replace(/\/$/, '')
    const noindex = notFound || r.noindex || seo.noindexSite
    const m = (attr, k, v) => (v ? `<meta ${attr}="${k}" content="${esc(v)}" />` : '')
    const ld = notFound ? null : { '@context': 'https://schema.org', '@graph': [organizationLd(base, site, seo), ...r.ld] }
    const head = [
      `<title>${esc(title)}</title>`, m('name', 'description', desc), m('name', 'keywords', r.keywords || seo.defaultKeywords),
      m('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'),
      m('name', 'theme-color', seo.themeColor), m('name', 'google-site-verification', seo.googleVerification), m('name', 'msvalidate.01', seo.bingVerification),
      m('name', 'yandex-verification', seo.yandexVerification),
      m('property', 'og:type', r.type), m('property', 'og:title', title), m('property', 'og:description', desc), m('property', 'og:image', img),
      m('property', 'og:url', url), m('property', 'og:locale', seo.ogLocale || 'tr_TR'), m('property', 'og:site_name', site.name),
      m('name', 'twitter:card', img ? 'summary_large_image' : 'summary'), m('name', 'twitter:site', seo.twitterHandle),
      notFound ? '' : `<link rel="canonical" href="${esc(url)}" />`,
      notFound ? '' : ['tr', 'en', 'de', 'ar'].map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(alt(l))}" />`).join('') + `<link rel="alternate" hreflang="x-default" href="${esc(alt('tr'))}" />`,
      `<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="${base}/rss.xml" />`,
      ld ? `<script type="application/ld+json" id="ld-json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : '',
    ].filter(Boolean).join('\n    ')
    const body = notFound ? '' : `<noscript><article><h1>${esc(r.title || site.name)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}${
      String(r.text || '').replace(/<[^>]*>/g, ' ').slice(0, 5000).split('\n').map((t) => t.trim()).filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('')}${
      (r.links || []).map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(' ')}</article></noscript>`
    const html = template
      .replace(/<title>[\s\S]*?<\/title>/, '')
      .replace(/<meta name="(description|theme-color)"[^>]*>/g, '')
      .replace('</head>', `    ${head}\n    ${String(seo.headScripts || '')}\n  </head>`)
      .replace('<div id="root"></div>', `<div id="root"></div>${body}`)
    // CSP index.html'deki <meta> ile tanımlı (fontlar, GA, harita/YouTube); helmet'in varsayılan header'ı bunları engellerdi.
    res.removeHeader('Content-Security-Policy')
    res.status(notFound ? 404 : 200).set('Cache-Control', 'public, max-age=60').type('html').send(html)
  })
}
