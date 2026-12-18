// Banner, popup ve ana sayfa bölümleri — hepsi küçük JSON-tabanlı tablolar.
import { Router } from 'express'
import { requireAuth, guardModule } from '../auth.js'
import { crudRouter } from '../crud.js'
import { db } from '../db.js'

function editorGuardedCrud(opts) {
  const router = Router()
  router.use(requireAuth, guardModule(opts.perm || opts.table))
  router.use('/', crudRouter(opts))
  return router
}

export const bannersRouter = editorGuardedCrud({ table: 'banners', jsonFields: ['actions_json', 'translations_json'], orderBy: 'placement, sort_order, id' })
export const popupsRouter = editorGuardedCrud({ table: 'popups', jsonFields: ['items_json', 'translations_json'], orderBy: 'sort_order, id', beforeSave: validatePopup })

function validatePopup(b) {
  if (!['image', 'html', 'news'].includes(b.content_type)) throw new Error('Geçersiz popup içerik tipi')
  if (!['all', 'desktop', 'mobile'].includes(b.device)) throw new Error('Geçersiz cihaz seçimi')
  if (!['_self', '_blank'].includes(b.link_target)) b.link_target = '_self'
  if (!['once_per_session', 'always'].includes(b.show_rule)) throw new Error('Geçersiz gösterim kuralı')
  b.link_url = String(b.link_url || '').trim()
  if (b.link_url && !SAFE_URL.test(b.link_url)) throw new Error('Geçersiz bağlantı adresi')
  if (b.content_type === 'image' && !b.image) throw new Error('Görsel popup için görsel yükleyin')
  if (b.content_type === 'html' && !String(b.body_html || '').replace(/<[^>]*>/g, '').trim() && !/<img/i.test(b.body_html || '')) throw new Error('Popup metni boş olamaz')
  if (b.starts_at && b.ends_at && b.starts_at > b.ends_at) throw new Error('Bitiş tarihi başlangıçtan önce olamaz')
  return b
}
export const homeSectionsRouter = editorGuardedCrud({ table: 'home_sections', jsonFields: ['config_json', 'translations_json'], orderBy: 'sort_order, id' })
// Menü öğesi doğrulama: güvenli URL şemaları, hedef/konum beyaz listesi.
const SAFE_URL = /^(https?:\/\/|\/(?!\/)|mailto:|tel:|#)/i
// Üst öğe: aynı grupta, kendisi alt öğe olmayan, kendinden farklı bir kayıt olmalı (tek seviye, döngü yok).
function navParent(b) {
  const pid = Number(b.parent_id) || 0
  if (!pid) return 0
  const p = db.prepare('SELECT id, group_key, parent_id FROM nav_items WHERE id = ?').get(pid)
  if (!p || p.id === Number(b.id) || p.parent_id || p.group_key !== b.group_key) throw new Error('Geçersiz üst menü öğesi')
  if (b.id && db.prepare('SELECT 1 FROM nav_items WHERE parent_id = ?').get(b.id)) throw new Error('Alt öğeleri olan bir öğe başka öğenin altına taşınamaz')
  return pid
}
function validateNav(b) {
  const type = ['internal', 'module', 'external'].includes(b.link_type) ? b.link_type : 'internal'
  const url = String(b.url || '').trim()
  if (type !== 'internal' && !SAFE_URL.test(url)) throw new Error('Geçersiz adres: http(s)://, / ile başlayan yol, mailto: veya tel: olmalı')
  if (type === 'module' && !url.startsWith('/')) throw new Error('Modül bağlantısı site içi yol olmalı')
  const location = String(b.location || '').split(',').filter((l) => l === 'header' || l === 'footer').join(',')
  return { ...b, link_type: type, url: type === 'internal' ? '' : url, slug: type === 'internal' ? b.slug : '',
    target: b.target === '_blank' ? '_blank' : '_self', location, status: b.status ? 1 : 0, parent_id: navParent(b) }
}
export const navRouter = editorGuardedCrud({ table: 'nav_items', perm: 'nav', jsonFields: ['translations_json'], orderBy: 'group_sort_order, sort_order, id', beforeSave: validateNav })
export const worksRouter = editorGuardedCrud({ table: 'works', jsonFields: ['images_json', 'body_json', 'translations_json'], orderBy: 'group_key, page_slug, featured DESC, sort_order, id' })
export const categoriesRouter = editorGuardedCrud({ table: 'categories', jsonFields: ['translations_json'], orderBy: 'sort_order, id' })
export const artifactsRouter = editorGuardedCrud({ table: 'artifacts', jsonFields: ['translations_json'], orderBy: 'sort_order, id' })
