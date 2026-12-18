// Çok dilli içerik yardımcıları. TR her zaman taban (gerçek kolonlar); EN/AR/DE
// her tablodaki translations_json kolonunda { en:{...}, ar:{...}, de:{...} } olarak durur.
// Public API bir satırı döndürmeden önce istenen dile göre alanların üstüne yazar
// (çeviri eksikse TR'ye düşer).
export const LANGS = ['tr', 'en', 'ar', 'de']
export const EXTRA_LANGS = ['en', 'ar', 'de']

// Tablo -> çevrilebilir alanlar (public API override + otomatik çeviri ortak kullanır).
export const TRANSLATABLE = {
  nav_items: ['label', 'group_label'],
  pages: ['title', 'lead', 'body_html', 'body_json', 'data_json', 'seo_title', 'seo_description'],
  news: ['title', 'summary', 'tag', 'body_html', 'body_json', 'seo_title', 'seo_description'],
  banners: ['kicker', 'title', 'lead', 'actions_json'],
  home_sections: ['title', 'config_json'],
  works: ['title', 'meta', 'text', 'body_json'],
  artifacts: ['title', 'cat', 'era'],
  categories: ['name'],
  events: ['title', 'category', 'venue', 'summary', 'body_html'],
  albums: ['title', 'summary', 'images_json'],
  documents: ['title', 'category'],
  people: ['role', 'bio'],
  news_categories: ['name'],
  popups: ['title', 'body_html'],
}

export function pickLang(req) {
  const l = String(req.query.lang || 'tr').toLowerCase()
  return LANGS.includes(l) ? l : 'tr'
}

// row: translations_json zaten JSON.parse edilmiş olabilir ya da ham string olabilir.
export function withTranslation(row, lang, fields) {
  if (!row) return row
  if (lang === 'tr' || !fields?.length) return row
  let tr
  const raw = row.translations_json
  try { tr = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { tr = null }
  const t = tr?.[lang]
  if (!t) return row
  const out = { ...row }
  for (const f of fields) {
    const v = t[f]
    if (v === undefined || v === null || v === '') continue
    // *_json alanları: çeviri bozuk JSON ise TR'yi koru. Satır zaten parse edildiyse obje, değilse string döner.
    if (f.endsWith('_json')) {
      let obj = v
      if (typeof v === 'string') { try { obj = JSON.parse(v) } catch { continue } }
      out[f] = typeof row[f] === 'string' ? JSON.stringify(obj) : obj
      continue
    }
    out[f] = v
  }
  return out
}

// translations_json[lang].hidden === true ise kayıt o dilde yayınlanmaz (liste dışı, detay 404).
export function isHiddenIn(row, lang) {
  if (!row || lang === 'tr') return false
  let tr
  try { tr = typeof row.translations_json === 'string' ? JSON.parse(row.translations_json) : row.translations_json } catch { return false }
  return tr?.[lang]?.hidden === true
}

export function withTranslationList(rows, lang, fields) {
  return rows.filter((r) => !isHiddenIn(r, lang)).map((r) => withTranslation(r, lang, fields))
}
