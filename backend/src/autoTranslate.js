// TR kaydedilince EN/AR/DE çevirilerini arka planda otomatik doldurur.
// Kurallar: elle girilmiş çeviri (translations_json[lang]._auto içinde olmayan dolu alan) asla ezilmez.
// Otomatik çeviriler _auto[alan] = TR değerinin hash'i ile işaretlenir, TR değişince yeniden çevrilir.
// Kapatmak için site_settings.i18n = { "autoTranslate": false }.
import { createHash } from 'node:crypto'
import { db } from './db.js'
import { EXTRA_LANGS } from './i18n.js'

const hash = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12)

// Çeviri çıktısını düzelt: MyMemory etiket artıkları (<g id>, <ex/>), baş/son boşluk, sondaki fazla virgül,
// kaynak büyük harfle başlıyorsa çıktı da öyle başlasın ("Vakıf" -> "foundation" değil "Foundation").
function clean(out, src) {
  if (typeof out !== 'string' || typeof src !== 'string') return out
  let s = out.replace(/<\/?(g|x|ex|bx)\b[^>]*>/g, '').replace(/\s+([,.;:!?])/g, '$1').trim()
  if (!/[,;]$/.test(src.trim())) s = s.replace(/[,;]+$/, '')
  if (/^\p{Lu}/u.test(src.trim())) s = s.replace(/^\p{Ll}/u, (c) => c.toUpperCase())
  return s
}

function enabled() {
  try {
    const row = db.prepare("SELECT value_json FROM site_settings WHERE key = 'i18n'").get()
    return JSON.parse(row?.value_json || '{}')?.autoTranslate !== false
  } catch { return true }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0

// Yedek sağlayıcı (Google kota/engel verirse). MyMemory ~500 karakter sınırı: cümle bazlı parçala.
async function tMyMemory(text, tl) {
  const chunks = String(text).match(/[^.!?\n]{1,450}[.!?\n]*\s*/g) || [text]
  let out = ''
  for (const c of chunks) {
    if (!/\p{L}/u.test(c)) { out += c; continue }
    const r = await fetch('https://api.mymemory.translated.net/get?langpair=tr|' + tl + '&q=' + encodeURIComponent(c.trim()),
      { signal: AbortSignal.timeout(15000) })
    const j = await r.json()
    if (j?.responseStatus !== 200 || j.quotaFinished) throw new Error('mymemory ' + j?.responseStatus)
    out += j.responseData.translatedText + (c.match(/\s*$/)[0] || '')
  }
  return /[:;]\s*$/.test(text) ? out : out.replace(/[:;]+(\s*)$/, '$1')
}

// İkinci Google ucu (ayrı kota): dict-chrome-ex, POST q.
async function tDict(text, tl) {
  const r = await fetch('https://translate.googleapis.com/translate_a/t?client=dict-chrome-ex&sl=tr&tl=' + tl, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams({ q: text }), signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw new Error('dict ' + r.status)
  const j = await r.json()
  const v = Array.isArray(j) ? (Array.isArray(j[0]) ? j[0][0] : j[0]) : null
  if (typeof v !== 'string' || !v) throw new Error('dict boş')
  return v
}

async function tText(text, tl) {
  if (!text || !/\p{L}/u.test(text)) return text
  // Kota koruması: istekler arası en az 400ms, 429'da artan bekleme ile tekrar.
  { const gap = 400 - (Date.now() - last); if (gap > 0) await sleep(gap); last = Date.now()
    const d = await tDict(text, tl).catch(() => null); if (d) return d }
  for (const wait of [0, 5000, 20000, 60000, 120000]) {
    if (wait) await sleep(wait)
    const gap = 400 - (Date.now() - last); if (gap > 0) await sleep(gap)
    last = Date.now()
    const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=tr&dt=t&tl=' + tl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams({ q: text }),
      signal: AbortSignal.timeout(15000),
    })
    if (r.status === 429 || r.status >= 500) { const d = await tDict(text, tl).catch(() => null); if (d) return d
      if (!wait) { const m = await tMyMemory(text, tl).catch(() => null); if (m) return m } continue }
    if (!r.ok) throw new Error('translate ' + r.status)
    const j = await r.json()
    return (j?.[0] || []).map((s) => s[0]).join('') || text
  }
  throw new Error('translate 429 (kota)')
}

// HTML: sadece etiketler arasındaki metin parçaları çevrilir, etiket/attribute'lar korunur.
async function tHtml(html, tl) {
  const parts = String(html).split(/(<[^>]*>)/)
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].startsWith('<') && parts[i].trim()) {
      const m = parts[i].match(/^(\s*)([\s\S]*?)(\s*)$/)
      parts[i] = m[1] + await tText(m[2], tl) + m[3]
    }
  }
  return parts.join('')
}

// JSON içinde sadece metin yaprakları çevrilir. Yol/adres/görsel/teknik anahtarlar ve link gibi duran değerler korunur.
const SKIP_KEYS = new Set(['to', 'href', 'url', 'link', 'img', 'image', 'src', 'video', 'icon', 'tone', 'variant', 'year', 'slug', 'id', 'type', 'key', 'date', 'color', 'target', 'file', 'email', 'phone'])
const looksTech = (s) => /^(\/|https?:|mailto:|tel:|#)/.test(s.trim()) || !/\p{L}{2}/u.test(s)
async function tDeep(v, tl, key) {
  if (typeof v === 'string') return SKIP_KEYS.has(key) || looksTech(v) ? v : (/<[a-z][^>]*>/i.test(v) ? tHtml(v, tl) : clean(await tText(v, tl), v))
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await tDeep(x, tl, key)); return out }
  if (v && typeof v === 'object') { const out = {}; for (const [k, x] of Object.entries(v)) out[k] = await tDeep(x, tl, k); return out }
  return v
}

async function tValue(field, v, tl) {
  if (v == null || v === '') return v
  if (field === 'body_html') return tHtml(v, tl)
  if (field.endsWith('_json')) return tDeep(v, tl, '')
  if (typeof v === 'string') return tText(v, tl)
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(typeof x === 'string' ? await tText(x, tl) : x); return out }
  return v
}

const queue = new Map() // `${table}:${id}` -> fields, aynı kayıt üst üste kaydedilirse tek iş
let running = false

export function queueTranslate(table, id, fields) {
  if (!fields?.length || !enabled()) return
  queue.set(`${table}:${id}`, { table, id, fields })
  if (!running) run()
}

async function run() {
  running = true
  while (queue.size) {
    const [key, job] = queue.entries().next().value
    queue.delete(key)
    try { await translateRow(job) } catch (e) {
      console.error('[autoTranslate]', key, e.message)
      // Kota hatasında 10 dk sonra tekrar dene (en fazla 6 kez).
      const n = (job.tries || 0) + 1
      if (n <= 6) setTimeout(() => { if (!queue.has(key)) { queue.set(key, { ...job, tries: n }); if (!running) run() } }, 600000)
    }
  }
  running = false
}

async function translateRow({ table, id, fields }) {
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id)
  if (!row) return
  let tr
  try { tr = JSON.parse(row.translations_json || '{}') || {} } catch { tr = {} }
  let changed = false
  for (const lang of EXTRA_LANGS) {
    const t = tr[lang] || (tr[lang] = {})
    const auto = t._auto || (t._auto = {})
    for (const f of fields) {
      let src = row[f]
      if (f.endsWith('_json')) { try { src = JSON.parse(src) } catch { continue } }
      if (src == null || src === '' || (Array.isArray(src) && !src.length)) continue
      const filled = t[f] != null && t[f] !== ''
      // _auto[f] = "kaynakHash:çıktıHash". Çıktı hash'i tutmuyorsa admin çeviriyi elle düzenlemiş demektir.
      const [sh, oh] = String(auto[f] || '').split(':')
      if (filled && (!auto[f] || oh !== hash(t[f]))) { delete auto[f]; continue }
      if (filled && sh === hash(src)) {
        const fixed = f === 'body_html' || f.endsWith('_json') ? t[f] : clean(t[f], src)
        if (fixed !== t[f]) { t[f] = fixed; auto[f] = sh + ':' + hash(fixed); changed = true }
        continue
      }
      t[f] = await tValue(f, src, lang)
      if (f !== 'body_html' && !f.endsWith('_json')) t[f] = clean(t[f], src)
      auto[f] = hash(src) + ':' + hash(t[f])
      changed = true
    }
  }
  if (!changed) return
  // Çeviri sürerken kullanıcı tekrar kaydetmiş olabilir: güncel satırdaki elle girilenleri koru.
  let cur
  try { cur = JSON.parse(db.prepare(`SELECT translations_json FROM ${table} WHERE id = ?`).get(id)?.translations_json || '{}') || {} } catch { cur = {} }
  for (const lang of EXTRA_LANGS) {
    const c = cur[lang] || {}
    for (const [k, v] of Object.entries(c)) {
      if (k === '_auto') continue
      if (k === 'hidden') { tr[lang].hidden = v; continue }
      const was = String(c._auto?.[k] || '').split(':')[1]
      if (v != null && v !== '' && was !== hash(v)) { tr[lang][k] = v; delete tr[lang]._auto?.[k] }
    }
  }
  db.prepare(`UPDATE ${table} SET translations_json = ? WHERE id = ?`).run(JSON.stringify(tr), id)
}

// Site ayarları (slogan/adres/saat) ve arayüz metinleri (ui-strings.json): eksik çevirileri doldurur.
// site.i18n[lang][alan] boşsa ya da otomatikse ve kaynak değiştiyse çevrilir. Arayüz metinleri
// site_settings 'ui_i18n' = { en: { "TR metin": "çeviri" } } içinde, elle düzeltilen asla ezilmez
// (sadece eksik anahtarlar doldurulur).
export async function translateSettings(uiStrings) {
  if (!enabled()) return
  const get = (k) => { try { return JSON.parse(db.prepare('SELECT value_json FROM site_settings WHERE key = ?').get(k)?.value_json || 'null') } catch { return null } }
  const put = (k, v) => db.prepare('INSERT INTO site_settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json').run(k, JSON.stringify(v))
  try {
    const site = get('site')
    if (site) {
      site.i18n ||= {}
      let changed = false
      for (const lang of EXTRA_LANGS) {
        const t = site.i18n[lang] ||= {}
        const auto = t._auto ||= {}
        for (const f of ['tagline', 'address', 'hours', 'footerBrandTop', 'copyright']) {
          const src = site[f]
          if (!src || (t[f] && (!auto[f] || auto[f] === hash(src)))) continue
          t[f] = clean(await tText(src, lang), src); auto[f] = hash(src); changed = true
        }
      }
      if (changed) { const cur = get('site') || site; cur.i18n = site.i18n; put('site', cur) }
    }
    const ui = get('ui_i18n') || {}
    // Kaydederken güncel DB'yi oku: admin'in bu sırada yaptığı düzenlemeler kazanır.
    const save = () => { const cur = get('ui_i18n') || {}; for (const l of EXTRA_LANGS) cur[l] = { ...ui[l], ...cur[l] }; put('ui_i18n', cur) }
    for (const lang of EXTRA_LANGS) {
      ui[lang] ||= {}
      let n = 0
      for (const s of uiStrings) {
        if (ui[lang][s]) continue
        ui[lang][s] = clean(await tText(s, lang), s)
        if (++n % 20 === 0) save()
      }
      save()
    }
  } catch (e) {
    console.error('[autoTranslate] settings', e.message)
    setTimeout(() => translateSettings(uiStrings), 600000)
  }
}

// Sunucu açılışında mevcut tüm kayıtları sıraya al (zaten güncel olanlar hızlıca atlanır).
export function translateAll(tables) {
  for (const [table, fields] of Object.entries(tables)) {
    for (const { id } of db.prepare(`SELECT id FROM ${table}`).all()) queueTranslate(table, id, fields)
  }
}
