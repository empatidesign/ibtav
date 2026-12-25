import { routeMap } from '../slugs.js'
// Kimlik doğrulama gerektirmeyen, public frontend'in tükettiği salt-okunur uçlar.
// Sadece status='published' kayıtlar döner; draft'lar sızdırılmaz.
// Çok dillilik: ?lang=en|ar|de ile TR taban alanların üstüne translations_json'daki
// çeviri yazılır (eksikse sessizce TR'ye düşer). bkz. ../i18n.js
import { Router } from 'express'
import { db, LIVE_SQL } from '../db.js'
import { PRIVATE_SETTING_KEYS } from '../mailer.js'
import { pickLang, withTranslation, withTranslationList, isHiddenIn, TRANSLATABLE } from '../i18n.js'

export const publicRouter = Router()
// Kısa önbellek; Express res.json zaten ETag üretip 304 döndürüyor.
publicRouter.use((req, res, next) => { res.set('Cache-Control', 'no-cache'); next() })

function parseJsonFields(row, fields) {
  const out = { ...row }
  for (const f of fields) {
    try { out[f] = JSON.parse(row[f]) } catch { out[f] = row[f] }
  }
  return out
}

// Belirtilen dilde gizlenmiş sayfaların "grup/slug" anahtarları (menüden de düşürülür).
function hiddenPageKeys(lang) {
  if (lang === 'tr') return new Set()
  return new Set(db.prepare('SELECT group_key, slug, translations_json FROM pages').all()
    .filter((p) => isHiddenIn(p, lang)).map((p) => `${p.group_key}/${p.slug}`))
}

const F = { ...TRANSLATABLE, nav: TRANSLATABLE.nav_items, homeSections: TRANSLATABLE.home_sections }

publicRouter.get('/settings', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare('SELECT * FROM site_settings').all()
  const out = {}
  for (const r of rows) {
    if (PRIVATE_SETTING_KEYS.has(r.key)) continue
    try { out[r.key] = JSON.parse(r.value_json) } catch { out[r.key] = null }
  }
  if (out.site) out.site = applySiteLang(out.site, lang)
  res.json(out)
})

// site_settings['site'] çevirileri: site.i18n[lang] = { name, tagline, address, hours }
// (geriye dönük uyumluluk: site.names[lang] varsa name için öncelikli kullanılır)
function applySiteLang(site, lang) {
  if (lang === 'tr' || !site) return site
  const out = { ...site }
  const t = site.i18n?.[lang] || {}
  const name = site.names?.[lang] || t.name
  if (name) out.name = name
  for (const f of ['tagline', 'address', 'hours', 'footerBrandTop', 'copyright']) {
    if (t[f]) out[f] = t[f]
  }
  return out
}

// Menü ağacı: grup (üst menü) → öğeler. Pasif öğeler ve gizli sayfalara giden öğeler atlanır.
// Her öğede konum (header/footer), hedef pencere ve bağlantı türü (internal/module/external) döner.
function buildNav(lang) {
  const hiddenPages = hiddenPageKeys(lang)
  const groups = []
  const byKey = new Map()
  const byId = new Map()
  for (const r of withTranslationList(db.prepare('SELECT * FROM nav_items WHERE status = 1 ORDER BY group_sort_order, sort_order, id').all(), lang, F.nav)) {
    if (r.link_type === 'internal' && hiddenPages.has(`${r.group_key}/${r.slug}`)) continue
    if (!byKey.has(r.group_key)) { const g = { key: r.group_key, label: r.group_label, items: [] }; byKey.set(r.group_key, g); groups.push(g) }
    byId.set(r.id, { slug: r.slug, label: r.label, linkType: r.link_type, url: r.url, children: [], _p: r.parent_id, _g: r.group_key,
      target: r.target === '_blank' ? '_blank' : '_self', location: String(r.location || '').split(',').filter(Boolean) })
  }
  // Alt menü (tek seviye): parent aynı grupta aktif bir üst öğeyse onun children'ına, değilse gruba eklenir.
  for (const it of byId.values()) {
    const parent = it._p ? byId.get(it._p) : null
    ;(parent && parent._g === it._g && !parent._p ? parent.children : byKey.get(it._g).items).push(it)
  }
  for (const it of byId.values()) { delete it._p; delete it._g }
  return groups
}

publicRouter.get('/nav', (req, res) => res.json(buildNav(pickLang(req))))

publicRouter.get('/pages/:group/:slug', (req, res) => {
  const lang = pickLang(req)
  const row = db.prepare(`SELECT p.*, pt.key as type_key FROM pages p LEFT JOIN page_types pt ON pt.id = p.page_type_id
    WHERE p.group_key = ? AND p.slug = ? AND ${LIVE_SQL}`).get(req.params.group, req.params.slug)
  if (!row || isHiddenIn(row, lang)) return res.status(404).json({ error: 'Bulunamadı' })
  res.json(withTranslation(parseJsonFields(row, ['body_json', 'data_json', 'gallery_json']), lang, F.pages))
})

publicRouter.get('/pages/:group', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare(`SELECT id, group_key, slug, title, lead, sort_order, translations_json FROM pages
    WHERE group_key = ? AND ${LIVE_SQL} ORDER BY sort_order, id`).all(req.params.group)
  res.json(withTranslationList(rows, lang, F.pages).map((r) => { delete r.translations_json; return r }))
})

publicRouter.get('/news', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare(`SELECT * FROM news WHERE ${LIVE_SQL} ORDER BY sort_order, date DESC, id DESC`).all()
  // İsteğe bağlı sayfalama: ?limit=&offset= (verilmezse hepsi)
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 0, 0), 100)
  const offset = Math.max(parseInt(req.query.offset) || 0, 0)
  const visible = rows.filter((r) => !isHiddenIn(r, lang))
  res.set('X-Total-Count', String(visible.length))
  res.json((limit ? visible.slice(offset, offset + limit) : visible).map((r) => withTranslation(parseJsonFields(r, ['body_json', 'gallery_json']), lang, F.news)))
})

publicRouter.post('/news/:slug/view', (req, res) => {
  // Okunma sayacı: yalnızca yayındaki haber; istemci oturum başına bir kez çağırır, genel /api rate-limit de geçerli
  const r = db.prepare(`UPDATE news SET view_count = view_count + 1 WHERE slug = ? AND ${LIVE_SQL}`).run(String(req.params.slug).slice(0, 200))
  res.status(r.changes ? 204 : 404).end()
})

publicRouter.get('/news/:slug', (req, res) => {
  const lang = pickLang(req)
  const row = db.prepare(`SELECT * FROM news WHERE slug = ? AND ${LIVE_SQL}`).get(req.params.slug)
  if (!row || isHiddenIn(row, lang)) return res.status(404).json({ error: 'Bulunamadı' })
  res.json(withTranslation(parseJsonFields(row, ['body_json', 'gallery_json']), lang, F.news))
})

// --- Etkinlik, galeri, belge, kurul ---
const PUB = "status = 'published'"
publicRouter.get('/events', (req, res) => {
  const lang = pickLang(req)
  const when = req.query.when === 'past' ? "AND COALESCE(NULLIF(ends_at,''), starts_at) < date('now','localtime')"
    : req.query.when === 'upcoming' ? "AND COALESCE(NULLIF(ends_at,''), starts_at) >= date('now','localtime')" : ''
  const order = req.query.when === 'upcoming' ? 'starts_at ASC' : 'starts_at DESC'
  const rows = db.prepare(`SELECT * FROM events WHERE ${PUB} ${when} ORDER BY ${order}, id DESC`).all()
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(r, lang, F.events)))
})
publicRouter.get('/events/:slug', (req, res) => {
  const lang = pickLang(req)
  const row = db.prepare(`SELECT * FROM events WHERE slug = ? AND ${PUB}`).get(req.params.slug)
  if (!row || isHiddenIn(row, lang)) return res.status(404).json({ error: 'Bulunamadı' })
  res.json(withTranslation(row, lang, F.events))
})
publicRouter.get('/albums', (req, res) => {
  const lang = pickLang(req)
  const kind = req.query.kind === 'video' ? 'video' : req.query.kind === 'photo' ? 'photo' : null
  const rows = db.prepare(`SELECT * FROM albums WHERE ${PUB} ${kind ? 'AND kind = ?' : ''} ORDER BY sort_order, date DESC, id DESC`).all(...(kind ? [kind] : []))
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(parseJsonFields(r, ['images_json']), lang, F.albums)))
})
publicRouter.get('/albums/:slug', (req, res) => {
  const lang = pickLang(req)
  const row = db.prepare(`SELECT * FROM albums WHERE slug = ? AND ${PUB}`).get(req.params.slug)
  if (!row || isHiddenIn(row, lang)) return res.status(404).json({ error: 'Bulunamadı' })
  res.json(withTranslation(parseJsonFields(row, ['images_json']), lang, F.albums))
})
publicRouter.get('/documents', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare(`SELECT id, title, category, year, file_url, file_size, translations_json FROM documents WHERE ${PUB} ORDER BY category, year DESC, sort_order, id`).all()
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(r, lang, F.documents)))
})
publicRouter.get('/people', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare('SELECT * FROM people WHERE active = 1 ORDER BY board, sort_order, id').all()
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(r, lang, F.people)))
})

// Site içi arama: haber, sayfa, etkinlik, eser, belge. Basit LIKE, en fazla 10'ar sonuç.
publicRouter.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80)
  if (q.length < 2) return res.json({ q, results: [] })
  const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`
  const run = (sql) => db.prepare(sql).all(like, like)
  const results = [
    ...run(`SELECT 'news' type, title, slug, summary text, date FROM news WHERE ${LIVE_SQL} AND (title LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\') ORDER BY date DESC LIMIT 10`)
      .map((r) => ({ ...r, url: `/haberler/${r.slug}` })),
    ...run(`SELECT 'page' type, title, slug, group_key, lead text FROM pages WHERE ${LIVE_SQL} AND (title LIKE ? ESCAPE '\\' OR lead LIKE ? ESCAPE '\\') LIMIT 10`)
      .map((r) => ({ ...r, url: `/${r.group_key}/${r.slug}` })),
    ...run(`SELECT 'event' type, title, slug, summary text, starts_at date FROM events WHERE ${PUB} AND (title LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\') ORDER BY starts_at DESC LIMIT 10`)
      .map((r) => ({ ...r, url: `/etkinlikler/${r.slug}` })),
    ...run(`SELECT 'document' type, title, file_url url, year FROM documents WHERE ${PUB} AND (title LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\') LIMIT 10`),
  ].map((r) => ({ ...r, text: String(r.text || '').replace(/<[^>]*>/g, '').slice(0, 200) }))
  res.json({ q, results })
})

publicRouter.get('/banners', (req, res) => {
  const lang = pickLang(req)
  const placement = req.query.placement || 'home_hero'
  const rows = db.prepare("SELECT * FROM banners WHERE placement = ? AND active = 1 AND (coalesce(starts_at,'') = '' OR starts_at <= date('now','localtime')) AND (coalesce(ends_at,'') = '' OR ends_at >= date('now','localtime')) ORDER BY sort_order, id").all(placement)
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(parseJsonFields(r, ['actions_json']), lang, F.banners)))
})

publicRouter.get('/popups', (req, res) => {
  const rows = db.prepare('SELECT * FROM popups WHERE active = 1 ORDER BY id DESC').all()
  res.json(rows.map((r) => parseJsonFields(r, ['items_json'])))
})

publicRouter.get('/home-sections', (req, res) => {
  const lang = pickLang(req)
  const rows = db.prepare('SELECT * FROM home_sections WHERE visible = 1 ORDER BY sort_order, id').all()
  res.json(rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(parseJsonFields(r, ['config_json']), lang, F.homeSections)))
})

// Public sitenin tüm içeriği tek istekte, frontend/src/content.js ile aynı şekilde.
// ?lang=en|ar|de ile çevrilmiş içerik döner (varsayılan tr).
publicRouter.get('/bundle', (req, res) => {
  const lang = pickLang(req)
  const settings = {}
  for (const r of db.prepare('SELECT * FROM site_settings').all()) {
    if (PRIVATE_SETTING_KEYS.has(r.key)) continue
    try { settings[r.key] = JSON.parse(r.value_json) } catch {}
  }
  if (settings.site) settings.site = applySiteLang(settings.site, lang)
  const nav = buildNav(lang)
  const works = withTranslationList(db.prepare(`SELECT * FROM works WHERE ${LIVE_SQL} ORDER BY sort_order, id`).all(), lang, F.works)
  const pages = {}
  const rows = withTranslationList(db.prepare(`SELECT p.*, pt.key AS kind FROM pages p LEFT JOIN page_types pt ON pt.id = p.page_type_id
    WHERE ${LIVE_SQL} ORDER BY p.sort_order, p.id`).all(), lang, F.pages)
  for (const r of rows) {
    const p = { title: r.title, lead: r.lead, body: JSON.parse(r.body_json || '[]'), html: r.body_html || '', img: r.cover_image || '', gallery: JSON.parse(r.gallery_json || '[]'),
      seo: { title: r.seo_title, description: r.seo_description, image: r.seo_image, keywords: r.seo_keywords, canonical: r.canonical_url, noindex: !!r.noindex } }
    if (r.kind && r.kind !== 'simple') p.kind = r.kind
    let data = JSON.parse(r.data_json || 'null')
    if (r.kind === 'people') data = (data || []).map((x) => x.role ?? x)
    if (r.kind === 'videos') data = (data || []).map((x) => (x.youtube ? x : x.title ?? x))
    if (r.kind === 'gallery') data = data?.count ?? data ?? 12
    const mine = works.filter((w) => w.group_key === r.group_key && w.page_slug === r.slug)
    if (mine.length) {
      const map = (w) => ({ title: w.title, meta: w.meta, text: w.text, img: w.img, images: JSON.parse(w.images_json), body: JSON.parse(w.body_json) })
      const feat = mine.filter((w) => w.featured).map(map)
      if (feat.length) p.featured = feat
      data = mine.filter((w) => !w.featured).map(map)
    }
    if (data !== null) p.data = data
    ;(pages[r.group_key] ||= {})[r.slug] = p
  }
  const newsCats = new Map(withTranslationList(db.prepare('SELECT * FROM news_categories').all(), lang, ['name']).map((c) => [c.id, c]))
  const HL = { manset: 0, surmanset: 1 }
  const news = db.prepare(`SELECT * FROM news WHERE ${LIVE_SQL} ORDER BY sort_order, date DESC, id DESC`).all()
    .filter((n) => !isHiddenIn(n, lang) && (!n.category_id || newsCats.get(n.category_id)?.active))
    .sort((a, b) => (HL[a.headline] ?? 2) - (HL[b.headline] ?? 2)) // stabil: manşet > sürmanşet > diğerleri
    .map((n) => withTranslation(n, lang, F.news))
    .map((n) => ({
      html: n.body_html || '',
      seo: { title: n.seo_title, description: n.seo_description, image: n.seo_image || n.cover_image, keywords: n.seo_keywords, canonical: n.canonical_url, noindex: !!n.noindex },
      slug: n.slug, title: n.title, date: n.date, tag: newsCats.get(n.category_id)?.name || n.tag, category: newsCats.get(n.category_id)?.slug || '', headline: n.headline || '', views: n.view_count || 0, summary: n.summary,
      body: JSON.parse(n.body_json || '[]'), img: n.cover_image, gallery: JSON.parse(n.gallery_json || '[]'),
    }))
  const artifacts = withTranslationList(db.prepare('SELECT * FROM artifacts WHERE active = 1 ORDER BY sort_order, id').all(), lang, F.artifacts)
  const cats = withTranslationList(db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all(), lang, F.categories)
  const museumCategories = cats.map((c) => c.name)
  const museumCategoryImages = Object.fromEntries(cats.filter((c) => c.img).map((c) => [c.name, c.img]))
  const heroSlides = withTranslationList(db.prepare("SELECT * FROM banners WHERE placement = 'home_hero' AND active = 1 AND (coalesce(starts_at,'') = '' OR starts_at <= date('now','localtime')) AND (coalesce(ends_at,'') = '' OR ends_at >= date('now','localtime')) ORDER BY sort_order, id").all(), lang, F.banners)
    .map((b) => ({ img: b.img, kicker: b.kicker, title: b.title, lead: b.lead, device: b.device || 'all', actions: [].concat(JSON.parse(b.actions_json || '[]') || []) }))
  const sx = settings.seo || {}
  const seo = { siteUrl: sx.siteUrl || '', titleTemplate: sx.titleTemplate || '', defaultTitle: sx.defaultTitle || '', defaultDescription: sx.defaultDescription || '',
    defaultKeywords: sx.defaultKeywords || '', ogImage: sx.ogImage || '', ogLocale: sx.ogLocale || 'tr_TR', twitterHandle: sx.twitterHandle || '',
    themeColor: sx.themeColor || '', gaId: sx.gaId || '', gtmId: sx.gtmId || '', noindexSite: !!sx.noindexSite, orgType: sx.orgType || '', foundingDate: sx.foundingDate || '',
    googleVerification: sx.googleVerification || '', bingVerification: sx.bingVerification || '' }
  const home = withTranslationList(db.prepare('SELECT * FROM home_sections WHERE visible = 1 ORDER BY sort_order, id').all(), lang, F.homeSections)
    .filter((r) => !isHiddenIn(r, lang))
    .map((r) => ({ key: r.section_key, title: r.title, config: JSON.parse(r.config_json || '{}') }))
  const today = new Date().toISOString().slice(0, 10)
  // Tarih aralığındaki aktif popup'lar, sıraya göre. Cihaz seçimi istemcide (ekran genişliği) yapılır.
  const popups = withTranslationList(db.prepare('SELECT * FROM popups WHERE active = 1 ORDER BY sort_order, id').all(), lang, ['title', 'body_html'])
    .filter((p) => (!p.starts_at || p.starts_at <= today) && (!p.ends_at || p.ends_at >= today))
    .map((p) => {
      const base = { id: p.id, type: p.content_type, title: p.title, rule: p.show_rule, device: p.device, link: p.link_url, target: p.link_target }
      if (p.content_type === 'image') return { ...base, image: p.image }
      if (p.content_type === 'html') return { ...base, html: p.body_html }
      const items = JSON.parse(p.items_json || '[]').map((s) => news.find((n) => n.slug === s)).filter(Boolean)
      return { ...base, items: items.length ? items : news.slice(0, 3) }
    })
  res.json({ lang, routes: routeMap(lang), seo, site: settings.site || {}, ui: settings.ui_i18n?.[lang] || {}, nav, pages, news, artifacts, museumCategories, museumCategoryImages, heroSlides, stats: settings.stats, home, popups, popup: popups[0] || null })
})
