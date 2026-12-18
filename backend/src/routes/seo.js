// robots.txt, llms.txt / llms-full.txt (AI/GEO), sitemap.xml ve rss.xml: tamamı DB'den dinamik üretilir.
// seo.aiBotPolicy: 'allow_all' | 'block_all' (bilinen AI eğitim/arama bot'larını engeller).
import { Router } from 'express'
import { db, LIVE_SQL } from '../db.js'
import { getSetting, baseUrl, esc, strip, bookSlug } from '../seo-meta.js'
import { routeMap, URL_LANGS } from '../slugs.js'

export const seoRouter = Router()
seoRouter.use((req, res, next) => { res.set('Cache-Control', 'public, max-age=600'); next() })

// Yalnızca model eğitimi için veri toplayan botlar (AI arama/yanıt botları bunlara dahil değil).
const AI_TRAINING_BOTS = ['GPTBot', 'Google-Extended', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Applebot-Extended', 'Bytespider', 'meta-externalagent']
const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'Google-Extended', 'ClaudeBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'CCBot', 'Applebot-Extended', 'Bytespider', 'meta-externalagent']

const livePages = () => db.prepare(`SELECT group_key, slug, title, lead, updated_at FROM pages WHERE ${LIVE_SQL} AND noindex = 0 ORDER BY group_key, sort_order, id`).all()
const liveNews = (limit = 1000) => db.prepare(`SELECT slug, title, summary, date, cover_image, updated_at FROM news WHERE ${LIVE_SQL} AND noindex = 0 ORDER BY date DESC, id DESC LIMIT ?`).all(limit)
const liveWorks = () => db.prepare(`SELECT group_key, page_slug, title FROM works WHERE ${LIVE_SQL}`).all()

seoRouter.get('/robots.txt', (req, res) => {
  const seo = getSetting('seo')
  const base = baseUrl(req, seo)
  res.type('text/plain')
  if (seo.noindexSite) return res.send('User-agent: *\nDisallow: /\n')
  // Özel metin girilmişse onu kullan; Sitemap satırı yoksa ekle.
  if (seo.robotsTxt?.trim()) {
    const t = seo.robotsTxt.replace(/^Sitemap:.*$/gim, '').trim()
    return res.send(`${t}\n\nSitemap: ${base}/sitemap.xml\n`)
  }
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/']
  const blocked = seo.aiBotPolicy === 'block_all' ? AI_BOTS : seo.aiBotPolicy === 'block_training' ? AI_TRAINING_BOTS : []
  for (const bot of blocked) lines.push('', `User-agent: ${bot}`, 'Disallow: /')
  lines.push('', `Sitemap: ${base}/sitemap.xml`)
  res.send(lines.join('\n') + '\n')
})

// llms.txt standardı (llmstxt.org): başlık, özet, önemli bağlantılar. Admin metni varsa onun altına otomatik liste eklenir.
function llms(req, full) {
  const seo = getSetting('seo'), site = getSetting('site')
  const base = baseUrl(req, seo)
  const out = [seo.llmsTxt?.trim() || `# ${site.name}\n\n> ${seo.defaultDescription || site.tagline || ''}`]
  const groups = {}
  for (const p of livePages()) (groups[p.group_key] ||= []).push(p)
  const labels = Object.fromEntries(db.prepare('SELECT DISTINCT group_key, group_label FROM nav_items').all().map((g) => [g.group_key, g.group_label]))
  for (const [g, list] of Object.entries(groups)) {
    out.push(`\n## ${labels[g] || g}\n`)
    for (const p of list) out.push(`- [${p.title}](${base}/${g}/${p.slug})${p.lead ? `: ${strip(p.lead)}` : ''}`)
  }
  out.push('\n## Haberler\n')
  for (const n of liveNews(full ? 1000 : 30)) out.push(`- [${n.title}](${base}/haberler/${n.slug}) (${n.date})${n.summary ? `: ${strip(n.summary)}` : ''}`)
  out.push('\n## İletişim\n', [site.address, site.phone, site.email, `${base}/iletisim`].filter(Boolean).map((x) => `- ${x}`).join('\n'))
  if (full) {
    out.push('\n## Sayfa içerikleri\n')
    for (const p of db.prepare(`SELECT group_key, slug, title, body_html, body_json FROM pages WHERE ${LIVE_SQL} AND noindex = 0`).all()) {
      const body = strip(p.body_html) || (() => { try { return JSON.parse(p.body_json).map((b) => (typeof b === 'string' ? b : b?.text || '')).join('\n\n') } catch { return '' } })()
      if (body) out.push(`### ${p.title}\nKaynak: ${base}/${p.group_key}/${p.slug}\n\n${body}\n`)
    }
  }
  return out.join('\n') + '\n'
}
seoRouter.get('/llms.txt', (req, res) => res.type('text/plain; charset=utf-8').send(llms(req, false)))
seoRouter.get('/llms-full.txt', (req, res) => res.type('text/plain; charset=utf-8').send(llms(req, true)))

seoRouter.get('/sitemap.xml', (req, res) => {
  const base = baseUrl(req)
  const d = (s) => (s ? `<lastmod>${String(s).slice(0, 10)}</lastmod>` : '')
  const urls = [
    { loc: '/', pr: '1.0' }, { loc: '/haberler', pr: '0.8' }, { loc: '/iletisim' }, { loc: '/bagis' }, { loc: '/kvkk', pr: '0.2' },
    ...livePages().map((p) => ({ loc: `/${p.group_key}/${p.slug}`, last: p.updated_at })),
    ...liveWorks().map((w) => ({ loc: `/${w.group_key}/${w.page_slug}/${bookSlug(w.title)}` })),
    ...liveNews().map((n) => ({ loc: `/haberler/${n.slug}`, last: n.updated_at || n.date, img: n.cover_image })),
  ]
  const abs = (u) => (/^https?:/.test(u) ? u : base + u)
  // Her sayfa 4 dilde ayrı <url>, hepsi birbirine hreflang ile bağlı (AR İngilizce slug).
  const maps = Object.fromEntries(URL_LANGS.map((l) => [l, routeMap(l)]))
  const loc = (l, p) => l === 'tr' ? p : `/${l}` + (p === '/' ? '' : p.split('/').map((x) => maps[l][x] || x).join('/'))
  const LS = ['tr', ...URL_LANGS]
  const body = urls.flatMap((u) => {
    const alts = LS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(base + encodeURI(loc(l, u.loc)))}"/>`).join('') +
      `<xhtml:link rel="alternate" hreflang="x-default" href="${esc(base + encodeURI(u.loc))}"/>`
    return LS.map((l) => `  <url><loc>${esc(base + encodeURI(loc(l, u.loc)))}</loc>${d(u.last)}${u.pr ? `<priority>${u.pr}</priority>` : ''}${alts}${
      u.img ? `<image:image><image:loc>${esc(abs(u.img))}</image:loc></image:image>` : ''}</url>`)
  }).join('\n')
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`)
})

seoRouter.get('/rss.xml', (req, res) => {
  const seo = getSetting('seo'), site = getSetting('site')
  const base = baseUrl(req, seo)
  const items = liveNews(30).map((n) => `    <item><title>${esc(n.title)}</title><link>${base}/haberler/${esc(n.slug)}</link><guid>${base}/haberler/${esc(n.slug)}</guid>` +
    `<pubDate>${new Date(n.date).toUTCString()}</pubDate><description>${esc(strip(n.summary))}</description></item>`).join('\n')
  res.type('application/rss+xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n    <title>${esc(site.name)}</title><link>${base}/</link>` +
    `<description>${esc(seo.defaultDescription || site.tagline || '')}</description><language>tr</language>\n${items}\n</channel></rss>\n`)
})
