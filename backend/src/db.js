// SQLite bağlantısı ve şema (migration). Dosya yoksa oluşturur, varsa açar.
import Database from 'better-sqlite3'
import fs from 'node:fs'
import { AsyncLocalStorage } from 'node:async_hooks'
import { DATA_DIR, DB_PATH } from './config.js'

fs.mkdirSync(DATA_DIR, { recursive: true })

export const db = new Database(DB_PATH)
db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL') // WAL ile güvenli, yazma performansını belirgin artırır
db.pragma('foreign_keys = ON')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','editor','viewer')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS page_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  fields_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL,
  group_label TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  lead TEXT DEFAULT '',
  body_json TEXT NOT NULL DEFAULT '[]',
  page_type_id INTEGER REFERENCES page_types(id),
  data_json TEXT NOT NULL DEFAULT 'null',
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  seo_image TEXT DEFAULT '',
  structured_data_json TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(group_key, slug)
);

CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  tag TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  body_json TEXT NOT NULL DEFAULT '[]',
  cover_image TEXT DEFAULT '',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  placement TEXT NOT NULL DEFAULT 'home_hero',
  img TEXT DEFAULT '',
  kicker TEXT DEFAULT '',
  title TEXT DEFAULT '',
  lead TEXT DEFAULT '',
  actions_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT DEFAULT '',
  ends_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS popups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  items_json TEXT NOT NULL DEFAULT '[]',
  show_rule TEXT NOT NULL DEFAULT 'once_per_session',
  starts_at TEXT DEFAULT '',
  ends_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS home_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_key TEXT UNIQUE NOT NULL,
  title TEXT DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  config_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL DEFAULT 'null'
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  topic TEXT DEFAULT 'Genel',
  message TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'contact',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  url TEXT NOT NULL,
  alt TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS works (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL,
  page_slug TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  meta TEXT DEFAULT '',
  text TEXT DEFAULT '',
  img TEXT DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  body_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS artifacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  cat TEXT DEFAULT '',
  era TEXT DEFAULT '',
  shape TEXT DEFAULT '',
  img TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS nav_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL,
  group_label TEXT NOT NULL,
  slug TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  group_sort_order INTEGER NOT NULL DEFAULT 0
);
`)

// İstek bağlamı (IP, user-agent): server.js middleware'i doldurur, logAudit okur.
export const auditCtx = new AsyncLocalStorage()

export function logAudit(userEmail, action, entity, entityId = '', details = null) {
  const req = auditCtx.getStore()
  db.prepare(
    'INSERT INTO audit_log (user_email, action, entity, entity_id, ip, user_agent, details) VALUES (?,?,?,?,?,?,?)'
  ).run(userEmail, action, entity, String(entityId), req?.ip || '', String(req?.get?.('user-agent') || '').slice(0, 300),
    details ? JSON.stringify(details) : '')
}

// --- 2026-12 migrasyon: ileri tarihli yayın, sıralama, SEO alanları ---
function addColumn(table, col, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`)
}
addColumn('users', 'pw_changed_at', 'INTEGER NOT NULL DEFAULT 0')
// Popup: görsel / zengin metin (editör) / haber listesi, cihaz ve sıra
addColumn('popups', 'content_type', "TEXT NOT NULL DEFAULT 'news'")
addColumn('popups', 'image', "TEXT NOT NULL DEFAULT ''")
addColumn('popups', 'body_html', "TEXT NOT NULL DEFAULT ''")
addColumn('popups', 'link_url', "TEXT NOT NULL DEFAULT ''")
addColumn('popups', 'link_target', "TEXT NOT NULL DEFAULT '_self'")
addColumn('popups', 'device', "TEXT NOT NULL DEFAULT 'all'")
addColumn('popups', 'sort_order', 'INTEGER NOT NULL DEFAULT 0')
addColumn('popups', 'translations_json', "TEXT NOT NULL DEFAULT '{}'")
addColumn('users', 'active', 'INTEGER NOT NULL DEFAULT 1')
addColumn('users', 'created_by', 'INTEGER DEFAULT NULL')
addColumn('audit_log', 'ip', "TEXT NOT NULL DEFAULT ''")
addColumn('audit_log', 'user_agent', "TEXT NOT NULL DEFAULT ''")
addColumn('audit_log', 'details', "TEXT NOT NULL DEFAULT ''")
db.exec('CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at)')

// --- Rol & yetki sistemi: roller DB'de, izinler "modul.eylem" dizisi ---
db.exec(`CREATE TABLE IF NOT EXISTS roles (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  permissions_json TEXT NOT NULL DEFAULT '[]',
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`)
export const PERM_MODULES = [
  { key: 'stats', label: 'İstatistikler', actions: ['view'] },
  { key: 'news', label: 'Haberler' }, { key: 'pages', label: 'Sayfalar' },
  { key: 'works', label: 'Eserler & Yayınlar' }, { key: 'artifacts', label: 'Müze Eserleri' },
  { key: 'categories', label: 'Müze Kategorileri' }, { key: 'page_types', label: 'Sayfa Türleri' },
  { key: 'banners', label: 'Bannerlar' }, { key: 'popups', label: 'Popuplar' },
  { key: 'home_sections', label: 'Ana Sayfa Bölümleri' }, { key: 'nav', label: 'Menü' },
  { key: 'media', label: 'Medya' }, { key: 'settings', label: 'Site & SEO Ayarları', actions: ['view', 'edit'] },
  { key: 'messages', label: 'Gelen Mesajlar' },
  { key: 'users', label: 'Kullanıcılar' }, { key: 'roles', label: 'Roller & Yetkiler' },
  { key: 'audit', label: 'İşlem Geçmişi', actions: ['view'] },
].map((m) => ({ actions: ['view', 'edit', 'delete'], ...m }))
export const ALL_PERMS = PERM_MODULES.flatMap((m) => m.actions.map((a) => `${m.key}.${a}`))
{
  const content = ['news', 'pages', 'works', 'artifacts', 'categories', 'banners', 'popups', 'home_sections', 'nav', 'media', 'messages']
  const seed = db.prepare('INSERT OR IGNORE INTO roles (key, name, description, permissions_json, is_system) VALUES (?,?,?,?,?)')
  seed.run('admin', 'Yönetici', 'Tüm yetkiler (değiştirilemez)', '[]', 1)
  seed.run('editor', 'Editör', 'İçerik ekler, düzenler, siler', JSON.stringify(['stats.view', 'page_types.view', 'page_types.edit', 'settings.view', 'settings.edit', ...content.flatMap((m) => [`${m}.view`, `${m}.edit`, `${m}.delete`])]), 0)
  seed.run('viewer', 'Görüntüleyici', 'Sadece görüntüler', JSON.stringify(['stats.view', 'page_types.view', 'settings.view', ...content.map((m) => `${m}.view`)]), 0)
}
// users.role üzerindeki eski CHECK('admin','editor','viewer') kısıtını kaldır (özel roller için).
if (/CHECK\s*\(\s*role/i.test(db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get().sql)) {
  db.pragma('foreign_keys = OFF')
  db.transaction(() => {
    db.exec(`CREATE TABLE users_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      name TEXT NOT NULL, role TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
      pw_changed_at INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_by INTEGER DEFAULT NULL)`)
    db.exec('INSERT INTO users_new (id,email,password_hash,name,role,created_at,pw_changed_at,active,created_by) SELECT id,email,password_hash,name,role,created_at,pw_changed_at,active,created_by FROM users')
    db.exec('DROP TABLE users; ALTER TABLE users_new RENAME TO users')
  })()
  db.pragma('foreign_keys = ON')
}
addColumn('news', 'publish_at', "TEXT DEFAULT ''")
addColumn('news', 'sort_order', 'INTEGER NOT NULL DEFAULT 0')
addColumn('news', 'seo_image', "TEXT DEFAULT ''")
addColumn('news', 'seo_keywords', "TEXT DEFAULT ''")
addColumn('news', 'canonical_url', "TEXT DEFAULT ''")
addColumn('news', 'noindex', 'INTEGER NOT NULL DEFAULT 0')
addColumn('news', 'body_html', "TEXT DEFAULT ''")
db.exec(`CREATE TABLE IF NOT EXISTS news_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, translations_json TEXT DEFAULT '{}')`)
addColumn('news', 'category_id', 'INTEGER NOT NULL DEFAULT 0')
addColumn('news', 'headline', "TEXT NOT NULL DEFAULT ''") // '' | manset | surmanset
addColumn('news', 'view_count', 'INTEGER NOT NULL DEFAULT 0')
// Tek seferlik: mevcut serbest etiketlerden kategori oluştur ve haberleri bağla
if (!db.prepare('SELECT 1 FROM news_categories LIMIT 1').get()) {
  db.transaction(() => {
    const tags = db.prepare("SELECT DISTINCT tag FROM news WHERE TRIM(COALESCE(tag,'')) <> ''").all().map((r) => r.tag.trim())
    tags.forEach((t, i) => {
      const slug = t.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `kategori-${i + 1}`
      const { lastInsertRowid } = db.prepare('INSERT OR IGNORE INTO news_categories (name, slug, sort_order) VALUES (?,?,?)').run(t, slug, i)
      if (lastInsertRowid) db.prepare('UPDATE news SET category_id = ? WHERE TRIM(tag) = ?').run(lastInsertRowid, t)
    })
  })()
}
addColumn('pages', 'publish_at', "TEXT DEFAULT ''")
addColumn('pages', 'body_html', "TEXT DEFAULT ''")
addColumn('pages', 'seo_keywords', "TEXT DEFAULT ''")
addColumn('pages', 'canonical_url', "TEXT DEFAULT ''")
addColumn('pages', 'noindex', 'INTEGER NOT NULL DEFAULT 0')
addColumn('works', 'publish_at', "TEXT DEFAULT ''")
addColumn('pages', 'cover_image', "TEXT DEFAULT ''")
addColumn('pages', 'gallery_json', "TEXT NOT NULL DEFAULT '[]'")
addColumn('categories', 'img', "TEXT DEFAULT ''")
addColumn('media', 'width', 'INTEGER DEFAULT 0')
addColumn('media', 'height', 'INTEGER DEFAULT 0')
addColumn('media', 'size', 'INTEGER DEFAULT 0')

// --- 2026-12 menü: harici adres desteği (link_type: internal=slug, external=url serbest adres) ---
addColumn('nav_items', 'link_type', "TEXT NOT NULL DEFAULT 'internal'")
addColumn('nav_items', 'url', "TEXT NOT NULL DEFAULT ''")
// --- 2026-12 menü (sultangazi düzeni): aktif/pasif, hedef pencere, konum (header/footer), modül bağlantısı ---
addColumn('nav_items', 'status', 'INTEGER NOT NULL DEFAULT 1')
addColumn('nav_items', 'target', "TEXT NOT NULL DEFAULT '_self'")
addColumn('nav_items', 'location', "TEXT NOT NULL DEFAULT 'header,footer'")
addColumn('nav_items', 'parent_id', 'INTEGER NOT NULL DEFAULT 0')
addColumn('banners', 'device', "TEXT NOT NULL DEFAULT 'all'")
// Tek seferlik: header'da sabit duran Haberler/İletişim artık menüden yönetilir (link_type=module).
if (db.pragma('user_version', { simple: true }) < 5) {
  const max = db.prepare('SELECT COALESCE(MAX(group_sort_order),0) m FROM nav_items').get().m
  const ins = db.prepare("INSERT INTO nav_items (group_key, group_label, slug, label, link_type, url, location, sort_order, group_sort_order) VALUES (?,?,'',?, 'module', ?, 'header', 0, ?)")
  if (!db.prepare("SELECT 1 FROM nav_items WHERE group_key='haberler'").get()) ins.run('haberler', 'Haberler', 'Haberler', '/haberler', max + 1)
  if (!db.prepare("SELECT 1 FROM nav_items WHERE group_key='iletisim'").get()) ins.run('iletisim', 'İletişim', 'İletişim', '/iletisim', max + 2)
  db.pragma('user_version = 5')
}

// --- 2026-12 çok dilli içerik (TR taban + EN/AR/DE çevirileri translations_json'da) ---
for (const t of ['news', 'pages', 'banners', 'home_sections', 'nav_items', 'works', 'categories', 'artifacts']) {
  addColumn(t, 'translations_json', "TEXT NOT NULL DEFAULT '{}'")
}

// Yayında mı? status=published ve publish_at boş ya da geçmiş.
export const LIVE_SQL = "status = 'published' AND (publish_at IS NULL OR publish_at = '' OR publish_at <= strftime('%Y-%m-%dT%H:%M', 'now', 'localtime'))"

// Sık kullanılan filtre/sıralama sütunları için indeksler.
db.exec(`
CREATE INDEX IF NOT EXISTS idx_news_live ON news(status, sort_order, date);
CREATE INDEX IF NOT EXISTS idx_pages_group ON pages(group_key, sort_order);
CREATE INDEX IF NOT EXISTS idx_works_live ON works(status, sort_order);
CREATE INDEX IF NOT EXISTS idx_banners_place ON banners(placement, active, sort_order);
CREATE INDEX IF NOT EXISTS idx_nav_order ON nav_items(group_sort_order, sort_order);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages(created_at);
`)

// --- 2026-12-14 ana sayfa bölümleri tamamen DB'den: kullanılmayan eski anahtarlar yerine gerçek bölümler ---
if (!db.prepare("SELECT 1 FROM home_sections WHERE section_key = 'promo'").get()) {
  const S = [
    ['hero', 'Tanıtım slaytı', {}],
    ['promo', 'Vakfı keşfedin', { items: [
      { to: '/vakif/hakkimizda', title: 'Vakıf', img: '/img/b-vakif.jpg', note: 'İslam bilim tarihini araştırıyor, yayınlıyor ve tanıtıyoruz.', tone: 'wine' },
      { to: '/fuat-sezgin/eserleri', title: 'G.A.S', img: '/img/b-bilim-tarihi.jpg', note: 'Geschichte des Arabischen Schrifttums: 17 ciltlik başyapıt.', tone: 'gold' },
      { to: '/vakif/burslar', title: 'Burslar', img: '/img/b-enstitu.jpg', note: 'Bilim tarihi öğrencilerine karşılıksız burs desteği.', tone: 'amber' },
    ] }],
    ['banners', 'Öne çıkanlar', { items: [
      { to: '/fuat-sezgin/ozgecmis', img: '/img/sezgin.jpg', text: 'Prof. Dr. Fuat Sezgin' },
      { to: '/haberler', img: '', text: '', latestNews: true },
      { to: '/bilim-tarihi/seminerler', img: '/img/visit.jpg', text: 'Bilim Tarihi Seminerleri devam ediyor' },
    ] }],
    ['news', 'Haberler ve duyurular', {}],
    ['media', 'Video ve öne çıkan kartlar', {
      video: { url: 'https://youtu.be/cRS-Yq3pQ9Y', img: 'https://img.youtube.com/vi/cRS-Yq3pQ9Y/maxresdefault.jpg', title: 'Bir Medeniyete Adanan Ömür: Fuat Sezgin' },
      items: [
        { img: '/img/kitaplar.webp', title: 'Kitaplar', text: 'Prof. Dr. Fuat Sezgin’in İslam bilim tarihine dair eserleri ve vakfımızın yayınları.', to: '/vakif/yayinlar', wide: true },
        { img: '/img/muze360.jpg', title: '360° Müze Turu', text: 'İslam bilim ve teknoloji tarihi müzesinde sanal olarak tur yapabilirsiniz. Müzemizde yer alan tüm eserlerimizi adeta müzedeymiş gibi sanal olarak görme fırsatına sahip olabilirsiniz.', to: 'https://sanalmuze.gov.tr/muzeler/ISTANBUL-TURK-ISLAM-BIL-TEK-TAR-MUZESI/' },
        { img: '/img/kutuphane.jpg', title: 'Kütüphane', text: 'Bilim tarihi araştırmacılarına açık zengin kaynak koleksiyonumuzu keşfedin.', to: '/vakif/kutuphane' },
      ] }],
  ]
  db.transaction(() => {
    db.prepare('DELETE FROM home_sections').run()
    const ins = db.prepare('INSERT INTO home_sections (section_key, title, visible, sort_order, config_json) VALUES (?,?,1,?,?)')
    S.forEach(([k, t, c], i) => ins.run(k, t, i, JSON.stringify(c)))
  })()
}

// --- 2026-12-14 yeni modüller (Sultangazi karşılaştırması): etkinlik, galeri, belge, kurul üyeleri ---
db.exec(`
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '', starts_at TEXT NOT NULL, ends_at TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '', body_html TEXT NOT NULL DEFAULT '', register_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft', sort_order INTEGER NOT NULL DEFAULT 0,
  translations_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS albums (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'photo', date TEXT NOT NULL DEFAULT '', cover TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]', video_url TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', sort_order INTEGER NOT NULL DEFAULT 0,
  translations_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '', file_url TEXT NOT NULL, file_size INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft', sort_order INTEGER NOT NULL DEFAULT 0,
  translations_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
  board TEXT NOT NULL DEFAULT 'yonetim', photo TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
  translations_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_events_live ON events(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_albums_live ON albums(status, kind, date);
CREATE INDEX IF NOT EXISTS idx_documents_live ON documents(status, category, year);
CREATE INDEX IF NOT EXISTS idx_people_board ON people(board, active, sort_order);
`)
{
  const NEW_MODS = [
    { key: 'events', label: 'Etkinlikler' }, { key: 'albums', label: 'Foto & Video Galeri' },
    { key: 'documents', label: 'Belgeler & Raporlar' }, { key: 'people', label: 'Kurul Üyeleri' },
  ]
  const idx = PERM_MODULES.findIndex((m) => m.key === 'banners')
  for (const m of NEW_MODS) if (!PERM_MODULES.some((x) => x.key === m.key)) {
    PERM_MODULES.splice(idx, 0, { actions: ['view', 'edit', 'delete'], ...m })
    ALL_PERMS.push(`${m.key}.view`, `${m.key}.edit`, `${m.key}.delete`)
  }
  // Mevcut editör/görüntüleyici rollerine yeni modül yetkilerini bir kez ekle.
  if (db.pragma('user_version', { simple: true }) < 6) {
    const add = (key, acts) => {
      const r = db.prepare('SELECT permissions_json FROM roles WHERE key = ?').get(key)
      if (!r) return
      const set = new Set(JSON.parse(r.permissions_json || '[]'))
      NEW_MODS.forEach((m) => acts.forEach((a) => set.add(`${m.key}.${a}`)))
      db.prepare('UPDATE roles SET permissions_json = ? WHERE key = ?').run(JSON.stringify([...set]), key)
    }
    add('editor', ['view', 'edit', 'delete']); add('viewer', ['view'])
    if (!db.prepare("SELECT 1 FROM news_categories WHERE name = 'Duyuru'").get()) {
      try { db.prepare("INSERT INTO news_categories (name, slug, active, sort_order) VALUES ('Duyuru','duyuru',1,0)").run() } catch {}
    }
    db.pragma('user_version = 6')
  }
}

// Dosya bazlı otomatik migration: backend/migrations/*.sql isim sırasıyla, her biri bir kez, transaction içinde.
// Yeni şema değişikliği = yeni dosya (ör. 002_xxx.sql). Sunucu açılışında ve `npm run migrate` ile uygulanır.
{
  const dir = new URL('../migrations/', import.meta.url)
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))')
  const done = new Set(db.prepare('SELECT name FROM schema_migrations').pluck().all())
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
    if (done.has(f)) continue
    db.transaction(() => {
      db.exec(fs.readFileSync(new URL(f, dir), 'utf8'))
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(f)
    })()
    console.log('[migration] uygulandı:', f)
  }
}
