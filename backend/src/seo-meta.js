// SEO/GEO ortak yardımcıları: rota -> meta + JSON-LD + düz metin özeti.
// Hem bot'lar için sunucu tarafı HTML enjeksiyonu (routes/render.js) hem sitemap/llms/rss (routes/seo.js) kullanır.
import { db, LIVE_SQL } from './db.js'

export function getSetting(key) {
  const row = db.prepare('SELECT value_json FROM site_settings WHERE key = ?').get(key)
  try { return row ? JSON.parse(row.value_json) : {} } catch { return {} }
}

export const baseUrl = (req, seo = getSetting('seo')) =>
  (/^https?:\/\//.test(seo.siteUrl || '') ? seo.siteUrl : `${req.protocol}://${req.get('host')}`).replace(/\/$/, '')

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const strip = (s = '') => String(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const parse = (s, d) => { try { return JSON.parse(s) ?? d } catch { return d } }
const textOf = (bodyJson, html) => (html ? html.replace(/<\/(p|h\d|li|div)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '') : '')
  || parse(bodyJson, []).map((b) => (typeof b === 'string' ? b : b?.text || '')).join('\n')
export const bookSlug = (t) => t.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function organizationLd(base, site, seo) {
  const sameAs = (site.social || []).map((s) => s.href).filter((h) => /^https?:\/\//.test(h || ''))
  const abs = (u) => (!u ? undefined : /^https?:/.test(u) ? u : base + u)
  return {
    '@type': seo.orgType || 'NGO', '@id': `${base}/#org`, name: site.name, alternateName: site.short || undefined,
    url: base + '/', logo: abs(site.logo || '/img/logo.webp'), description: seo.defaultDescription || site.tagline || undefined,
    email: site.email || undefined, telephone: site.phone || undefined, foundingDate: seo.foundingDate || undefined,
    founder: seo.founder ? { '@type': 'Person', name: seo.founder } : undefined,
    address: site.address ? { '@type': 'PostalAddress', streetAddress: site.address, addressCountry: 'TR' } : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  }
}

const crumbsLd = (base, items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: base + it.path })) })

// Verilen yol için meta bilgisi. Bulunamazsa { status: 404 }.
export function resolveRoute(pathname, base) {
  const site = getSetting('site'), seo = getSetting('seo')
  const home = { name: site.short || site.name || 'Ana sayfa', path: '/' }
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const r = { title: '', description: '', image: '', type: 'website', noindex: false, ld: [], text: '' }
  const [a, b, c] = parts
  if (!a) {
    r.ld.push({ '@type': 'WebSite', '@id': `${base}/#site`, url: base + '/', name: site.name, inLanguage: 'tr', publisher: { '@id': `${base}/#org` } })
    const news = db.prepare(`SELECT slug, title, summary FROM news WHERE ${LIVE_SQL} AND noindex = 0 ORDER BY date DESC LIMIT 5`).all()
    r.text = [site.tagline, seo.defaultDescription, ...news.map((n) => `${n.title}: ${n.summary || ''}`)].filter(Boolean).join('\n')
    r.links = news.map((n) => ({ href: `/haberler/${n.slug}`, label: n.title }))
  } else if (a === 'haberler' && !b) {
    r.title = 'Haberler'; r.description = site.newsLead || ''
    const news = db.prepare(`SELECT slug, title FROM news WHERE ${LIVE_SQL} AND noindex = 0 ORDER BY date DESC LIMIT 50`).all()
    r.links = news.map((n) => ({ href: `/haberler/${n.slug}`, label: n.title }))
    r.ld.push(crumbsLd(base, [home, { name: 'Haberler', path: '/haberler' }]))
  } else if (a === 'haberler' && b && !c) {
    const n = db.prepare(`SELECT * FROM news WHERE slug = ? AND ${LIVE_SQL}`).get(b)
    if (!n) return { status: 404 }
    Object.assign(r, { title: n.seo_title || n.title, description: n.seo_description || n.summary, image: n.seo_image || n.cover_image,
      keywords: n.seo_keywords, canonical: n.canonical_url, noindex: !!n.noindex, type: 'article', text: textOf(n.body_json, n.body_html) })
    r.ld.push({ '@type': 'NewsArticle', headline: n.title.slice(0, 110), description: n.summary || undefined, datePublished: n.date,
      dateModified: (n.updated_at || n.date).replace(' ', 'T'), image: r.image ? [r.image.startsWith('http') ? r.image : base + r.image] : undefined,
      mainEntityOfPage: `${base}/haberler/${n.slug}`, author: { '@id': `${base}/#org` }, publisher: { '@id': `${base}/#org` } })
    r.ld.push(crumbsLd(base, [home, { name: 'Haberler', path: '/haberler' }, { name: n.title, path: `/haberler/${n.slug}` }]))
  } else if (['kurullar', 'belgeler', 'etkinlikler', 'galeri'].includes(a) && (!b || ['etkinlikler', 'galeri'].includes(a))) {
    r.title = { kurullar: 'Kurullar', belgeler: 'Belgeler', etkinlikler: 'Etkinlikler', galeri: 'Galeri' }[a]
  } else if (['iletisim', 'bagis', 'kvkk'].includes(a) && !b) {
    r.title = { iletisim: 'İletişim', bagis: 'Bağış', kvkk: 'KVKK aydınlatma metni' }[a]
    r.description = { iletisim: site.contactIntro, bagis: site.donateLead, kvkk: '' }[a] || ''
    r.text = a === 'iletisim' ? [site.address, site.phone, site.email, site.hours].filter(Boolean).join('\n') : a === 'bagis' ? site.donateText || '' : site.kvkkText || ''
    r.ld.push(crumbsLd(base, [home, { name: r.title, path: `/${a}` }]))
  } else if (a && b) {
    const p = db.prepare(`SELECT * FROM pages WHERE group_key = ? AND slug = ? AND ${LIVE_SQL}`).get(a, b)
    if (!p) return { status: 404 }
    const group = db.prepare('SELECT group_label FROM nav_items WHERE group_key = ? LIMIT 1').get(a)?.group_label || a
    const trail = [home, { name: group, path: `/${a}/${b}` }, { name: p.title, path: `/${a}/${b}` }]
    if (c) {
      const w = db.prepare(`SELECT * FROM works WHERE group_key = ? AND page_slug = ? AND ${LIVE_SQL}`).all(a, b).find((x) => bookSlug(x.title) === c)
      if (!w) return { status: 404 }
      Object.assign(r, { title: w.title, description: strip(w.text).slice(0, 300), image: w.img, text: textOf(w.body_json, w.text) })
      r.ld.push({ '@type': 'Book', name: w.title, description: strip(w.text) || undefined, image: w.img ? base + w.img : undefined, author: seo.founder ? { '@type': 'Person', name: seo.founder } : undefined })
      trail.push({ name: w.title, path: `/${a}/${b}/${c}` })
    } else {
      Object.assign(r, { title: p.seo_title || p.title, description: p.seo_description || p.lead, image: p.seo_image || p.cover_image,
        keywords: p.seo_keywords, canonical: p.canonical_url, noindex: !!p.noindex, text: textOf(p.body_json, p.body_html) })
    }
    r.ld.push(crumbsLd(base, trail))
  } else return { status: 404 }
  return r
}
