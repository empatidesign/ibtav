// Dile göre URL segmentleri. Kanonik (iç) yol her zaman TR'dir: /haberler/<tr-slug>.
// EN/DE kendi dillerinde slug alır, AR İngilizce slug kullanır. Elle slug: translations_json[lang].slug.
// Sonuç düz bir harita: { trSegment: yerelSegment } (frontend ve SSR aynı haritayı kullanır).
import { db, LIVE_SQL } from './db.js'
import { bookSlug } from './seo-meta.js'

export const URL_LANGS = ['en', 'de', 'ar']
const STATIC = {
  en: { haberler: 'news', iletisim: 'contact', bagis: 'donate', kvkk: 'privacy', etkinlikler: 'events', galeri: 'gallery', belgeler: 'documents', kurullar: 'boards', arama: 'search' },
  de: { haberler: 'nachrichten', iletisim: 'kontakt', bagis: 'spenden', kvkk: 'datenschutz', etkinlikler: 'veranstaltungen', galeri: 'galerie', belgeler: 'dokumente', kurullar: 'gremien', arama: 'suche' },
}
export const slugify = (t = '') => bookSlug(String(t).replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/g, 'ss')).slice(0, 90)
const tj = (r) => { try { return JSON.parse(r.translations_json || '{}') || {} } catch { return {} } }

export function routeMap(lang) {
  if (!URL_LANGS.includes(lang)) return {}
  const L = lang === 'ar' ? 'en' : lang
  const map = { ...STATIC[L] }, used = new Set(Object.values(map))
  const add = (canon, t, field) => {
    if (!canon || map[canon]) return
    const x = tj(t)[L] || {}
    let s = slugify(x.slug || x[field] || '')
    if (!s || s === canon) return
    for (let i = 2; used.has(s); i++) s = `${s.replace(/-\d+$/, '')}-${i}`
    map[canon] = s; used.add(s)
  }
  for (const r of db.prepare('SELECT group_key, translations_json FROM nav_items WHERE status = 1 ORDER BY group_sort_order, sort_order, id').all()) add(r.group_key, r, 'group_label')
  for (const r of db.prepare(`SELECT slug, translations_json FROM pages WHERE ${LIVE_SQL}`).all()) add(r.slug, r, 'title')
  for (const r of db.prepare(`SELECT slug, translations_json FROM news WHERE ${LIVE_SQL}`).all()) add(r.slug, r, 'title')
  for (const t of ['events', 'albums']) for (const r of db.prepare(`SELECT slug, translations_json FROM ${t} WHERE status = 'published'`).all()) add(r.slug, r, 'title')
  for (const r of db.prepare(`SELECT title, translations_json FROM works WHERE ${LIVE_SQL}`).all()) add(bookSlug(r.title), r, 'title')
  return map
}

// /en/news/x -> { lang:'en', path:'/haberler/<tr-slug>' }
export function canonicalPath(pathname) {
  const parts = pathname.split('/').filter(Boolean)
  const lang = URL_LANGS.includes(parts[0]) ? parts.shift() : 'tr'
  if (lang === 'tr') return { lang, path: pathname }
  const rev = Object.fromEntries(Object.entries(routeMap(lang)).map(([k, v]) => [v, k]))
  return { lang, path: '/' + parts.map((p) => rev[decodeURIComponent(p)] || decodeURIComponent(p)).join('/') }
}

export function localPath(lang, path) {
  if (!URL_LANGS.includes(lang)) return path
  const m = routeMap(lang)
  return `/${lang}` + (path === '/' ? '' : path.split('/').map((s) => m[s] || s).join('/'))
}
