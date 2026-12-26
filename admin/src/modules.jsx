// Basit tablo CRUD modüllerinin şema tanımları (CrudPage için config nesneleri).
import { api } from './api.js'

const STATUS_OPTIONS = [{ value: 'draft', label: 'Taslak' }, { value: 'published', label: 'Yayında' }]
const STATUS_TOGGLE = { field: 'status', on: 'published', off: 'draft', label: 'Yayın', onLabel: 'Yayında', offLabel: 'Taslak', onAction: 'Yayınla', offAction: 'Taslağa al' }
const ACTIVE_TOGGLE = { field: 'active', on: true, off: false, label: 'Aktif' }

// Türkçe karakterleri sadeleştirip URL slug üretir
export function slugify(s) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' }
  return String(s || '').replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c]).toLowerCase()
    .replace(/<[^>]*>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90)
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const linesToHtml = (arr) => (Array.isArray(arr) ? arr : []).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')
const htmlToLines = (html) => {
  // DOMParser belgesi inert: createElement+innerHTML'deki gibi <img onerror> çalışmaz
  const d = new DOMParser().parseFromString(html || '', 'text/html').body
  return [...d.querySelectorAll('p,h2,h3,li,blockquote')].map((n) => n.textContent.trim()).filter(Boolean)
}
const toLocalInput = (v) => (v ? String(v).slice(0, 16) : '')

// Ortak SEO alan grubu
const seoFields = (imgKey = 'seo_image') => [
  { key: '_seo', type: 'section', label: 'SEO', hint: 'Boş bırakılan alanlar başlık/özet/kapak görselinden otomatik doldurulur.' },
  { key: 'seo_title', label: 'SEO başlığı', type: 'counter', max: 60, full: true },
  { key: 'seo_description', label: 'Meta açıklama', type: 'counter', max: 160, multiline: true, full: true },
  { key: 'seo_keywords', label: 'Anahtar kelimeler', hint: 'Virgülle ayırın', full: true },
  { key: 'canonical_url', label: 'Canonical URL', placeholder: 'https://…', full: true },
  { key: imgKey, label: 'Paylaşım (OG) görseli', type: 'image', aspect: 1.91, full: true },
  { key: 'noindex', label: 'Arama motorlarında gizle (noindex)', type: 'checkbox', full: true },
].map((f) => ({ ...f, side: true }))
const publishFields = [
  { key: '_pub', type: 'section', label: 'Yayın' },
  { key: 'status', label: 'Durum', type: 'select', options: STATUS_OPTIONS, full: true },
  { key: 'publish_at', label: 'Yayın zamanı (ileri tarih = zamanlı)', type: 'datetime-local', hint: 'Boş: hemen yayınlanır', full: true },
].map((f) => ({ ...f, side: true }))
// Gönderim öncesi ortak dönüşüm: slug, body_json senkronu, boolean
const prepBody = (b) => {
  const out = { ...b }
  for (const k of Object.keys(out)) if (k.startsWith('_')) delete out[k]
  if (!out.slug && out.title) out.slug = slugify(out.title)
  if ('body_html' in out) out.body_json = htmlToLines(out.body_html)
  // Elle girilen çeviri metni varsa o dilin body_json'u da ondan üretilsin (eski otomatik düz metin kalmasın)
  if (out.translations_json && typeof out.translations_json === 'object') {
    for (const t of Object.values(out.translations_json)) if (t && typeof t.body_html === 'string' && t.body_html.trim()) t.body_json = htmlToLines(t.body_html)
  }
  if ('publish_at' in out) out.publish_at = out.publish_at || ''
  if ('noindex' in out) out.noindex = out.noindex ? 1 : 0
  return out
}

export const newsConfig = {
  title: 'Haberler',
  basePath: '/news',
  fullPage: true,
  toggle: STATUS_TOGGLE,
  scheduleField: 'publish_at',
  reorderable: true,
  searchKeys: ['title', 'tag', 'slug', 'summary'],
  columns: [
    { key: 'cover_image', label: 'Görsel', render: (r) => r.cover_image ? <img className="thumb" src={r.cover_image} alt="" /> : null },
    { key: 'title', label: 'Başlık' },
    { key: 'date', label: 'Tarih' },
    { key: 'tag', label: 'Kategori' },
    { key: 'headline', label: 'Manşet', render: (r) => r.headline ? <span className="badge">{r.headline === 'manset' ? 'Manşet' : 'Sürmanşet'}</span> : null },
    { key: 'view_count', label: 'Okunma' },
  ],
  loadOptions: async () => ({ newsCategory: (await api.get('/news/categories')).map((c) => ({ value: c.id, label: c.name + (c.active ? '' : ' (pasif)') })) }),
  jsonTextFields: [],
  emptyValues: { slug: '', title: '', date: new Date().toISOString().slice(0, 10), tag: '', summary: '', body_html: '', body_json: [], cover_image: '', gallery_json: [], category_id: '', headline: '', status: 'draft', publish_at: '', seo_title: '', seo_description: '', seo_keywords: '', canonical_url: '', seo_image: '', noindex: false, translations_json: {} },
  prepareForEdit: (r) => ({ ...r, body_html: r.body_html || linesToHtml(r.body_json), publish_at: toLocalInput(r.publish_at), noindex: !!r.noindex }),
  beforeSubmit: prepBody,
  fields: [
    { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
    { key: 'slug', translatable: true, label: 'Slug (URL)', hint: 'Boş bırakılırsa başlıktan üretilir · /haberler/<slug> · EN/DE sekmesinde o dilin adresi (AR İngilizceyi kullanır), boşsa çeviri başlığından üretilir', full: true },
    { key: 'summary', label: 'Özet', type: 'richtext', compact: true, translatable: true },
    { key: 'body_html', label: 'Haber metni', type: 'richtext', minHeight: 420, translatable: true },
    { key: '_gal', type: 'section', label: 'Galeri' },
    { key: 'gallery_json', label: 'Galeri görselleri', type: 'gallery', coverKey: 'cover_image', hint: 'Çoklu yükleme yapabilir, sürükleyerek sıralayabilir, ★ ile kapak seçebilirsiniz.' },
    ...publishFields,
    { key: 'date', label: 'Haber tarihi', type: 'date', required: true, side: true, full: true },
    { key: 'category_id', label: 'Kategori', type: 'select', optionsFrom: 'newsCategory', side: true, full: true, hint: 'Listede yoksa "Yeni" ile hemen ekleyin',
      quickAdd: async (name) => { const c = await api.post('/news/categories', { name, slug: slugify(name), active: true, translations_json: {} }); return { value: c.id, label: c.name } } },
    { key: 'headline', label: 'Manşet durumu', type: 'select', side: true, full: true, options: [{ value: 'manset', label: 'Manşet' }, { value: 'surmanset', label: 'Sürmanşet' }], hint: 'Boş = normal haber. Manşetler listelerde en başta gösterilir.' },
    { key: '_media', type: 'section', label: 'Kapak görseli', hint: 'Yükleyin veya sürükleyin, ardından Kırp ile 16:9 ayarlayın.', side: true },
    { key: 'cover_image', label: 'Kapak', type: 'image', aspect: 16 / 9, side: true, full: true },
    ...seoFields(),
  ],
}

export const newsCategoriesConfig = {
  title: 'Haber Kategorileri',
  basePath: '/news/categories',
  toggle: ACTIVE_TOGGLE,
  reorderable: true,
  searchKeys: ['name', 'slug'],
  columns: [{ key: 'name', label: 'Ad' }, { key: 'slug', label: 'Slug' }],
  emptyValues: { name: '', slug: '', active: true, translations_json: {} },
  fields: [
    { key: 'name', label: 'Kategori adı', required: true, translatable: true },
    { key: 'slug', label: 'Slug', hint: 'Boş bırakılırsa addan üretilir' },
    { key: 'active', label: 'Aktif', type: 'checkbox' },
  ],
}

export const bannersConfig = {
  title: 'Bannerlar (Ana sayfa slaytı)',
  basePath: '/banners',
  modalWidth: 760,
  toggle: ACTIVE_TOGGLE,
  reorderable: true,
  searchKeys: ['title', 'kicker', 'placement'],
  columns: [
    { key: 'img', label: 'Görsel', render: (r) => r.img ? <img className="thumb" src={r.img} alt="" /> : null },
    { key: 'device', label: 'Cihaz', render: (r) => ({ desktop: 'Masaüstü', mobile: 'Mobil' }[r.device] || 'Tümü') },
    { key: 'ends_at', label: 'Yayın', render: (r) => r.ends_at ? `${r.starts_at || '…'} → ${r.ends_at}` : (r.starts_at ? `${r.starts_at} →` : 'Süresiz') },
    { key: 'title', label: 'Başlık' },
    { key: 'sort_order', label: 'Sıra' },
  ],
  jsonTextFields: ['actions_json'],
  emptyValues: { placement: 'home_hero', img: '', kicker: '', title: '', lead: '', actions_json: [], sort_order: 0, active: true, starts_at: '', ends_at: '', device: 'all', translations_json: {} },
  fields: [
    { key: 'placement', label: 'Yerleşim', hint: 'örn. home_hero' },
    { key: 'kicker', label: 'Üst başlık (kicker)', translatable: true },
    { key: 'img', label: 'Görsel', type: 'image', aspect: 16 / 9, full: true },
    { key: 'title', label: 'Başlık', full: true, translatable: true },
    { key: 'lead', label: 'Açıklama', type: 'textarea', full: true, rows: 2, translatable: true },
    { key: 'actions_json', label: 'Butonlar (JSON)', type: 'json', full: true, translatable: true, hint: '[{"to":"/muze","label":"Gez","variant":"gold"}]' },
    { key: 'device', label: 'Cihaz', type: 'select', options: [{ value: 'all', label: 'Tümü' }, { value: 'desktop', label: 'Sadece masaüstü' }, { value: 'mobile', label: 'Sadece mobil' }] },
    { key: 'sort_order', label: 'Sıra', type: 'number' },
    { key: 'active', label: 'Aktif mi?', type: 'checkbox' },
    { key: 'starts_at', label: 'Başlangıç (opsiyonel)', type: 'date' },
    { key: 'ends_at', label: 'Bitiş (opsiyonel)', type: 'date' },
  ],
}

export const popupsConfig = {
  title: 'Açılır pencereler (Popup)',
  basePath: '/popups',
  toggle: ACTIVE_TOGGLE,
  reorderable: true,
  searchKeys: ['title'],
  columns: [
    { key: 'title', label: 'Başlık' },
    { key: 'content_type', label: 'Tip' },
    { key: 'device', label: 'Cihaz' },
    { key: 'show_rule', label: 'Gösterim kuralı' },
    { key: 'ends_at', label: 'Bitiş' },
  ],
  jsonTextFields: ['items_json'],
  jsonArrayFields: ['items_json'],
  emptyValues: { title: '', active: true, content_type: 'image', image: '', body_html: '', link_url: '', link_target: '_self', device: 'all', items_json: [], show_rule: 'once_per_session', starts_at: '', ends_at: '', translations_json: {} },
  fields: [
    { key: 'title', label: 'Başlık', full: true, translatable: true, hint: 'Görsel popup\'ta alt metin olarak kullanılır' },
    { key: 'content_type', label: 'İçerik tipi', type: 'select', required: true, options: [{ value: 'image', label: 'Görsel' }, { value: 'html', label: 'Yazı (editör)' }, { value: 'news', label: 'Haber listesi' }] },
    { key: 'device', label: 'Cihaz', type: 'select', required: true, options: [{ value: 'all', label: 'Tümü' }, { value: 'desktop', label: 'Sadece masaüstü' }, { value: 'mobile', label: 'Sadece mobil' }] },
    { key: 'image', label: 'Popup görseli', type: 'image', full: true, showIf: (v) => v.content_type === 'image' },
    { key: 'body_html', label: 'Popup metni', type: 'richtext', minHeight: 280, full: true, translatable: true, showIf: (v) => v.content_type === 'html', hint: 'Editöre görsel, tablo, bağlantı ekleyebilirsiniz' },
    { key: 'items_json', label: 'Haber slug listesi (JSON dizi)', type: 'json', full: true, hint: 'Boş bırakılırsa son 3 haber. ["haber-slug-1"]', showIf: (v) => v.content_type === 'news' },
    { key: 'link_url', label: 'Tıklanınca gidilecek adres (opsiyonel)', full: true, showIf: (v) => v.content_type !== 'news', hint: '/sayfa veya https://...' },
    { key: 'link_target', label: 'Bağlantı açılışı', type: 'select', showIf: (v) => v.content_type !== 'news' && v.link_url, options: [{ value: '_self', label: 'Aynı sekme' }, { value: '_blank', label: 'Yeni sekme' }] },
    { key: 'show_rule', label: 'Gösterim kuralı', type: 'select', options: [{ value: 'once_per_session', label: 'Oturumda bir kez' }, { value: 'always', label: 'Her zaman' }] },
    { key: 'active', label: 'Aktif mi?', type: 'checkbox' },
    { key: 'starts_at', label: 'Başlangıç (opsiyonel)', type: 'date' },
    { key: 'ends_at', label: 'Bitiş (opsiyonel)', type: 'date' },
  ],
}

export const homeSectionsConfig = {
  title: 'Ana Sayfa Bölümleri',
  basePath: '/home-sections',
  allowDelete: false,
  allowCreate: false, // bölüm anahtarları frontend koduna gömülü, silinirse sayfa kırılır
  toggle: { field: 'visible', on: true, off: false, label: 'Görünür', onAction: 'Göster', offAction: 'Gizle' },
  reorderable: true,
  columns: [
    { key: 'section_key', label: 'Anahtar' },
    { key: 'title', label: 'Başlık' },
    { key: 'sort_order', label: 'Sıra' },
  ],
  jsonTextFields: ['config_json'],
  emptyValues: { section_key: '', title: '', sort_order: 0, visible: true, config_json: {}, translations_json: {} },
  fields: [
    { key: 'section_key', label: 'Anahtar', hint: 'Frontend kodunda sabit — değiştirmeyin' },
    { key: 'title', label: 'Başlık', translatable: true },
    { key: 'sort_order', label: 'Sıra', type: 'number' },
    { key: 'visible', label: 'Görünür mü?', type: 'checkbox' },
    { key: 'config_json', label: 'İçerik (JSON)', type: 'json', full: true, translatable: true, hint: 'promo/banners/media: items listesi (title, img, to, text/note). to http ile başlarsa yeni sekmede açılır. Görsel yolunu Medya sayfasından kopyalayın.' },
  ],
}

export const pageTypesConfig = {
  title: 'Sayfa Türleri',
  basePath: '/page-types',
  columns: [
    { key: 'key', label: 'Anahtar' },
    { key: 'label', label: 'Etiket' },
  ],
  jsonTextFields: ['fields'],
  jsonArrayFields: ['fields'],
  emptyValues: { key: '', label: '', fields: [] },
  prepareForEdit: (row) => ({ ...row, fields: row.fields_json }),
  beforeSubmit: (body) => { const { fields_json, ...rest } = body; return rest },
  fields: [
    { key: 'key', label: 'Anahtar', required: true, hint: 'örn. kisi (değiştirilemez, DB benzersiz)' },
    { key: 'label', label: 'Etiket', required: true },
    { key: 'fields', label: 'Ek alan şeması (JSON dizi, opsiyonel)', type: 'json', full: true, hint: '[{"key":"gorev","label":"Görev"}]' },
  ],
}

export function pagesConfig(pageTypes) {
  return {
    title: 'Sayfalar',
    basePath: '/pages',
    fullPage: true,
    toggle: STATUS_TOGGLE,
    scheduleField: 'publish_at',
    reorderable: true,
    searchKeys: ['title', 'slug', 'group_label'],
    columns: [
      { key: 'group_label', label: 'Grup' },
      { key: 'title', label: 'Başlık' },
      { key: 'slug', label: 'Slug' },
    ],
    jsonTextFields: ['data_json'],
    emptyValues: { group_key: '', group_label: '', slug: '', title: '', lead: '', body_html: '', body_json: [], page_type_id: '', data_json: {}, status: 'draft', publish_at: '', sort_order: 0, seo_title: '', seo_description: '', seo_image: '', seo_keywords: '', canonical_url: '', noindex: false, cover_image: '', gallery_json: [], translations_json: {} },
    loadOptions: async () => ({ pageType: (pageTypes || []).map((t) => ({ value: t.id, label: t.label })) }),
    prepareForEdit: (r) => ({ ...r, body_html: r.body_html || linesToHtml(r.body_json), publish_at: toLocalInput(r.publish_at), noindex: !!r.noindex }),
    beforeSubmit: (body) => ({ ...prepBody(body), page_type_id: body.page_type_id || null }),
    fields: [
      { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
      { key: 'slug', translatable: true, label: 'Slug', hint: 'Boş bırakılırsa başlıktan üretilir · EN/DE sekmesinde o dilin adresi (AR İngilizceyi kullanır), boşsa çeviri başlığından üretilir', full: true },
      { key: 'lead', label: 'Giriş metni', type: 'richtext', compact: true, translatable: true },
      { key: 'body_html', label: 'Sayfa metni', type: 'richtext', minHeight: 420, translatable: true },
      { key: 'gallery_json', label: 'Kaydırmalı görseller', type: 'gallery', coverKey: 'cover_image', hint: 'Sayfa metninin üstünde sağa sola kaydırmalı görünür. Çoklu yükleyebilir, sürükleyerek sıralayabilirsiniz. ★ seçilen görseli kırmızı bölümün arka planı yapar.' },
      { key: 'data_json', label: 'Ek veri (JSON, sayfa türüne özgü)', type: 'json', full: true, translatable: true },
      ...publishFields,
      { key: '_grp', type: 'section', label: 'Konum', side: true },
      { key: 'group_key', label: 'Grup anahtarı', required: true, hint: 'örn. vakif', side: true, full: true },
      { key: 'group_label', label: 'Grup etiketi', required: true, hint: 'örn. Vakıf', side: true, full: true },
      { key: 'page_type_id', label: 'Sayfa türü (opsiyonel)', type: 'select', optionsFrom: 'pageType', side: true, full: true },
      { key: 'cover_image', label: 'Kapak görseli', type: 'image', aspect: 16 / 5, side: true, full: true, hint: 'Başlığın yazdığı kırmızı bölümün arkasında görünür (önerilen 1920×600). Boşsa bölümün varsayılan görseli kullanılır.' },
      ...seoFields(),
    ],
  }
}

export const usersConfig = {
  title: 'Kullanıcılar',
  basePath: '/users',
  noBulk: true,
  columns: [
    { key: 'name', label: 'Ad' },
    { key: 'email', label: 'E-posta' },
    { key: 'role_name', label: 'Rol', render: (r) => r.role_name || r.role },
    { key: 'active', label: 'Durum', render: (r) => (r.active ? 'Aktif' : 'Pasif') },
    { key: 'created_by_name', label: 'Oluşturan', render: (r) => r.created_by_name || '-' },
    { key: 'created_at', label: 'Oluşturulma' },
  ],
  // Sadece atanabilir roller listelenir (backend de yetki yükseltmeyi engeller).
  loadOptions: async () => ({ roles: (await api.get('/roles')).filter((x) => x.assignable).map((x) => ({ value: x.key, label: x.name })) }),
  emptyValues: { email: '', password: '', name: '', role: 'editor', active: true },
  prepareForEdit: (row) => ({ ...row, password: '' }),
  beforeSubmit: (body) => { const b = { ...body }; if (!b.password) delete b.password; return b },
  fields: [
    { key: 'name', label: 'Ad Soyad', required: true },
    { key: 'email', label: 'E-posta', type: 'email', required: true, hint: 'Oluşturulduktan sonra değiştirilemez' },
    { key: 'role', label: 'Rol', type: 'select', optionsFrom: 'roles', required: true, hint: 'Yetkileri Yönetim > Roller & Yetkiler sayfasından düzenleyin' },
    { key: 'active', label: 'Hesap aktif', type: 'checkbox', hint: 'Pasif hesap giriş yapamaz, açık oturumları kapanır' },
    { key: 'password', label: 'Şifre', type: 'password', hint: 'Yeni kullanıcıda zorunlu, düzenlemede boş bırakılırsa değişmez (en az 8 karakter)' },
  ],
}

export async function fetchPageTypes() {
  return api.get('/page-types')
}

export const worksConfig = {
  title: 'Eserler & Yayınlar (kitaplar)',
  basePath: '/works',
  modalWidth: 900,
  toggle: STATUS_TOGGLE,
  scheduleField: 'publish_at',
  reorderable: true,
  searchKeys: ['title', 'meta', 'text'],
  prepareForEdit: (r) => ({ ...r, publish_at: toLocalInput(r.publish_at) }),
  beforeSubmit: (b) => ({ ...b, publish_at: b.publish_at || '' }),
  columns: [
    { key: 'img', label: 'Görsel', render: (r) => r.img ? <img className="thumb" src={r.img} alt="" /> : null },
    { key: 'title', label: 'Başlık' },
    { key: 'page_slug', label: 'Sayfa' },
    { key: 'featured', label: 'Öne çıkan', badge: true },
  ],
  jsonTextFields: [],
  emptyValues: { group_key: 'vakif', page_slug: 'yayinlar', featured: false, title: '', meta: '', text: '', img: '', images_json: [], body_json: [], sort_order: 0, status: 'published', translations_json: {} },
  fields: [
    { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
    { key: 'group_key', label: 'Bölüm', type: 'select', options: [{ value: 'vakif', label: 'Vakıf' }, { value: 'fuat-sezgin', label: 'Fuat Sezgin' }] },
    { key: 'page_slug', label: 'Sayfa', type: 'select', options: [{ value: 'yayinlar', label: 'Yayınlar' }, { value: 'eserleri', label: 'Eserleri' }] },
    { key: 'meta', label: 'Künye (yıl, cilt vb.)', translatable: true },
    { key: 'featured', label: 'Öne çıkan (üstte büyük, kaydırmalı gösterilir)', type: 'checkbox', hint: 'Birden fazla eser seçilebilir, listedeki sıraya göre alt alta dizilir' },
    { key: 'status', label: 'Durum', type: 'select', options: STATUS_OPTIONS },
    { key: 'publish_at', label: 'Yayın zamanı', type: 'datetime-local', hint: 'Boş: hemen' },
    { key: 'img', label: 'Kapak görseli', type: 'image', aspect: 3 / 4 },
    { key: 'images_json', label: 'Görseller', type: 'gallery', coverKey: 'img' },
    { key: 'text', label: 'Kısa açıklama', type: 'textarea', full: true, rows: 2, translatable: true },
    { key: 'body_json', label: 'Detay metni (her satır bir paragraf)', type: 'lines', full: true, rows: 6, translatable: true },
  ],
}

export const artifactsConfig = {
  title: 'Müze eserleri',
  basePath: '/artifacts',
  modalWidth: 700,
  toggle: ACTIVE_TOGGLE,
  reorderable: true,
  searchKeys: ['title', 'cat', 'era'],
  columns: [
    { key: 'img', label: 'Görsel', render: (r) => r.img ? <img className="thumb" src={r.img} alt="" /> : null },
    { key: 'title', label: 'Ad' },
    { key: 'cat', label: 'Kategori' },
    { key: 'era', label: 'Dönem' },
  ],
  jsonTextFields: [],
  emptyValues: { title: '', cat: '', era: '', shape: '', img: '', sort_order: 0, active: true, translations_json: {} },
  fields: [
    { key: 'title', label: 'Ad', required: true, full: true, translatable: true },
    { key: 'cat', label: 'Kategori', hint: 'Kategoriler sayfasındaki adlardan biri' },
    { key: 'era', label: 'Dönem', translatable: true },
    { key: 'shape', label: 'Şekil (ikon anahtarı)' },
    { key: 'active', label: 'Aktif mi?', type: 'checkbox' },
    { key: 'img', label: 'Görsel', type: 'image', aspect: 1, full: true },
  ],
}

export const categoriesConfig = {
  title: 'Müze kategorileri',
  basePath: '/categories',
  modalWidth: 480,
  reorderable: true,
  searchKeys: ['name'],
  columns: [{ key: 'name', label: 'Ad' }, { key: 'sort_order', label: 'Sıra' }],
  jsonTextFields: [],
  emptyValues: { name: '', img: '', sort_order: 0, translations_json: {} },
  fields: [
    { key: 'name', label: 'Ad', required: true, full: true, translatable: true },
    { key: 'img', label: 'Görsel', type: 'image', aspect: 4 / 3, full: true },
    { key: 'sort_order', label: 'Sıra', type: 'number' },
  ],
}

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('tr-TR') : '')
const fmtSize = (n) => (n ? (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`) : '')

export const eventsConfig = {
  title: 'Etkinlikler',
  basePath: '/events',
  modalWidth: 900,
  toggle: STATUS_TOGGLE,
  searchKeys: ['title', 'venue', 'category'],
  columns: [
    { key: 'img', label: 'Görsel', render: (r) => r.img ? <img className="thumb" src={r.img} alt="" /> : null },
    { key: 'title', label: 'Başlık' },
    { key: 'starts_at', label: 'Tarih', render: (r) => fmtDate(r.starts_at) + (r.ends_at && r.ends_at !== r.starts_at ? ` – ${fmtDate(r.ends_at)}` : '') },
    { key: 'venue', label: 'Yer' },
  ],
  emptyValues: { title: '', slug: '', category: '', starts_at: '', ends_at: '', venue: '', address: '', img: '', summary: '', body_html: '', register_url: '', status: 'published', sort_order: 0, translations_json: {} },
  fields: [
    { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
    { key: 'category', label: 'Tür', placeholder: 'Konferans, sergi, seminer…', translatable: true },
    { key: 'status', label: 'Durum', type: 'select', options: STATUS_OPTIONS },
    { key: 'starts_at', label: 'Başlangıç', type: 'datetime-local', required: true },
    { key: 'ends_at', label: 'Bitiş', type: 'datetime-local', hint: 'Tek günlükse boş bırakın' },
    { key: 'venue', label: 'Mekân', translatable: true },
    { key: 'address', label: 'Adres' },
    { key: 'register_url', label: 'Kayıt / bilet adresi', placeholder: 'https://' },
    { key: 'slug', translatable: true, label: 'Adres (slug)', hint: 'Boş: başlıktan üretilir · EN/DE sekmesinde o dilin adresi (AR İngilizceyi kullanır), boşsa çeviri başlığından üretilir' },
    { key: 'img', label: 'Afiş / görsel', type: 'image', aspect: 16 / 9 },
    { key: 'summary', label: 'Kısa açıklama', type: 'textarea', full: true, rows: 2, translatable: true },
    { key: 'body_html', label: 'Detay', type: 'richtext', translatable: true },
  ],
}

export const albumsConfig = {
  title: 'Foto & Video Galeri',
  basePath: '/albums',
  modalWidth: 900,
  toggle: STATUS_TOGGLE,
  reorderable: true,
  searchKeys: ['title', 'source'],
  columns: [
    { key: 'cover', label: 'Kapak', render: (r) => r.cover ? <img className="thumb" src={r.cover} alt="" /> : null },
    { key: 'title', label: 'Başlık' },
    { key: 'kind', label: 'Tür', render: (r) => (r.kind === 'video' ? 'Video' : `Foto (${(r.images_json || []).length})`) },
    { key: 'date', label: 'Tarih', render: (r) => fmtDate(r.date) },
  ],
  emptyValues: { title: '', slug: '', kind: 'photo', date: new Date().toISOString().slice(0, 10), cover: '', images_json: [], video_url: '', source: '', summary: '', status: 'published', sort_order: 0, translations_json: {} },
  fields: [
    { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
    { key: 'kind', label: 'Tür', type: 'select', options: [{ value: 'photo', label: 'Fotoğraf albümü' }, { value: 'video', label: 'Video' }] },
    { key: 'date', label: 'Tarih', type: 'date' },
    { key: 'status', label: 'Durum', type: 'select', options: STATUS_OPTIONS },
    { key: 'source', label: 'Kaynak / çeken' },
    { key: 'video_url', label: 'Video adresi (YouTube / Vimeo)', placeholder: 'https://www.youtube.com/watch?v=…', full: true, showIf: (v) => v.kind === 'video' },
    { key: 'cover', label: 'Kapak görseli', type: 'image', aspect: 16 / 9 },
    { key: 'images_json', label: 'Fotoğraflar', type: 'gallery', coverKey: 'cover', showIf: (v) => v.kind !== 'video' },
    { key: 'summary', label: 'Açıklama', type: 'textarea', full: true, rows: 2, translatable: true },
  ],
}

export const documentsConfig = {
  title: 'Belgeler & Raporlar',
  basePath: '/documents',
  modalWidth: 700,
  toggle: STATUS_TOGGLE,
  reorderable: true,
  searchKeys: ['title', 'category', 'year'],
  columns: [
    { key: 'title', label: 'Başlık' },
    { key: 'category', label: 'Kategori' },
    { key: 'year', label: 'Yıl' },
    { key: 'file_size', label: 'Dosya', render: (r) => r.file_url ? <a href={r.file_url} target="_blank" rel="noreferrer">PDF {fmtSize(r.file_size)}</a> : null },
  ],
  emptyValues: { title: '', category: 'Faaliyet Raporu', year: String(new Date().getFullYear()), file_url: '', file_size: 0, status: 'published', sort_order: 0, translations_json: {} },
  fields: [
    { key: 'title', label: 'Başlık', required: true, full: true, translatable: true },
    { key: 'category', label: 'Kategori', placeholder: 'Faaliyet Raporu, Mali Tablo, Vakıf Senedi…', translatable: true },
    { key: 'year', label: 'Yıl' },
    { key: 'status', label: 'Durum', type: 'select', options: STATUS_OPTIONS },
    { key: 'file_url', label: 'PDF dosyası', type: 'file', uploadPath: '/documents/upload', sizeKey: 'file_size', required: true, hint: 'En fazla 25 MB, yalnızca PDF' },
  ],
}

const BOARDS = [{ value: 'yonetim', label: 'Yönetim Kurulu' }, { value: 'denetim', label: 'Denetim Kurulu' }, { value: 'mutevelli', label: 'Mütevelli Heyeti' }, { value: 'bilim', label: 'Bilim Kurulu' }]
export const peopleConfig = {
  title: 'Kurullar',
  basePath: '/people',
  modalWidth: 700,
  toggle: ACTIVE_TOGGLE,
  reorderable: true,
  searchKeys: ['name', 'role'],
  columns: [
    { key: 'photo', label: 'Fotoğraf', render: (r) => r.photo ? <img className="thumb" src={r.photo} alt="" /> : null },
    { key: 'name', label: 'Ad Soyad' },
    { key: 'role', label: 'Görev' },
    { key: 'board', label: 'Kurul', render: (r) => BOARDS.find((b) => b.value === r.board)?.label || r.board },
  ],
  emptyValues: { name: '', role: '', board: 'yonetim', photo: '', bio: '', active: true, sort_order: 0, translations_json: {} },
  fields: [
    { key: 'name', label: 'Ad Soyad', required: true },
    { key: 'role', label: 'Görev', placeholder: 'Başkan, Üye…', translatable: true },
    { key: 'board', label: 'Kurul', type: 'select', options: BOARDS },
    { key: 'active', label: 'Sitede göster', type: 'checkbox' },
    { key: 'photo', label: 'Fotoğraf', type: 'image', aspect: 1 },
    { key: 'bio', label: 'Kısa özgeçmiş', type: 'textarea', full: true, rows: 4, translatable: true },
  ],
}
