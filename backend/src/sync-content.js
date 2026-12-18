// frontend/src/content.js'teki güncel statik veriyi DB'ye aktarır (tek seferlik, bayrakla korunur).
// Yeniden çalıştırmak için: node src/sync-content.js --force
import { db, logAudit } from './db.js'
import * as c from './seed-content.js'

const force = process.argv.includes('--force')
const done = db.prepare("SELECT 1 FROM site_settings WHERE key = 'content_synced'").get()
if (done && !force) { console.log('Zaten senkronize. --force ile tekrar çalıştırın.'); process.exit(0) }

const typeId = Object.fromEntries(db.prepare('SELECT id, key FROM page_types').all().map((t) => [t.key, t.id]))

db.transaction(() => {
  // Sayfalar: başlık/giriş/metin/tür/veri. list sayfalarının kitapları works tablosuna gider.
  const upPage = db.prepare(`INSERT INTO pages (group_key, group_label, slug, title, lead, body_json, page_type_id, data_json, status, sort_order)
    VALUES (@g, @gl, @s, @title, @lead, @body, @type, @data, 'published', @sort)
    ON CONFLICT(group_key, slug) DO UPDATE SET title=@title, lead=@lead, body_json=@body, page_type_id=@type, data_json=@data`)
  db.prepare('DELETE FROM works').run()
  const insWork = db.prepare(`INSERT INTO works (group_key, page_slug, featured, title, meta, text, img, images_json, body_json, sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
  const labels = Object.fromEntries(c.nav.map((g) => [g.key, g.label]))
  for (const [g, slugs] of Object.entries(c.pages)) {
    Object.entries(slugs).forEach(([s, p], i) => {
      const isBooks = p.kind === 'list' && p.featured
      let data = p.data ?? null
      if (p.kind === 'people' || p.kind === 'videos') data = (data || []).map((x) => (typeof x === 'string' ? (p.kind === 'people' ? { role: x } : { title: x }) : x))
      if (p.kind === 'gallery' && typeof data === 'number') data = { count: data }
      upPage.run({ g, gl: labels[g] || g, s, title: p.title, lead: p.lead || '', body: JSON.stringify(p.body || []),
        type: typeId[p.kind || 'simple'] || typeId.simple, data: JSON.stringify(isBooks ? null : data), sort: i })
      if (isBooks) {
        p.featured.forEach((f, k) => insWork.run(g, s, 1, f.title, f.meta || '', f.text || '', f.images?.[0] || '', JSON.stringify(f.images || []), JSON.stringify(f.body || []), k))
        p.data.forEach((d, k) => insWork.run(g, s, 0, d.title, d.meta || '', d.text || '', d.img || '', JSON.stringify(d.images || []), JSON.stringify(d.body || []), k))
      }
    })
  }

  // Haber görselleri (boşsa)
  const upNews = db.prepare("UPDATE news SET cover_image = ?, gallery_json = ? WHERE slug = ? AND (cover_image = '' OR cover_image IS NULL)")
  c.news.forEach((n) => upNews.run(n.img, JSON.stringify(n.gallery), n.slug))

  // Müze eserleri ve kategoriler
  db.prepare('DELETE FROM artifacts').run()
  const insA = db.prepare('INSERT INTO artifacts (title, cat, era, shape, img, sort_order) VALUES (?,?,?,?,?,?)')
  c.artifacts.forEach((a, i) => insA.run(a.title, a.cat, a.era, a.shape, a.img, i))
  db.prepare('DELETE FROM categories').run()
  const insC = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?,?)')
  c.museumCategories.forEach((n, i) => insC.run(n, i))

  // Hero slaytları
  db.prepare("DELETE FROM banners WHERE placement = 'home_hero'").run()
  const insB = db.prepare("INSERT INTO banners (placement, img, kicker, title, lead, actions_json, sort_order, active) VALUES ('home_hero',?,?,?,?,?,?,1)")
  c.heroSlides.forEach((h, i) => insB.run(h.img, h.kicker, h.title, h.lead, JSON.stringify(h.actions || []), i))

  // Site ayarlarına videolar, istatistikler
  const row = db.prepare("SELECT value_json FROM site_settings WHERE key = 'site'").get()
  const site = row ? JSON.parse(row.value_json) : {}
  site.videos = site.videos || c.site.videos
  const set = db.prepare('INSERT INTO site_settings (key, value_json) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json')
  set.run('site', JSON.stringify(site))
  set.run('stats', JSON.stringify(c.stats))
  set.run('content_synced', JSON.stringify(new Date().toISOString()))
  logAudit('system', 'sync', 'content', '')
})()
console.log('content.js → DB aktarıldı.')
