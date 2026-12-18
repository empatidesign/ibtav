// Aktif dil tercihi: localStorage'da saklanır, sayfa her yüklendiğinde main.jsx tarafından
// /api/public/bundle?lang= ile okunur. Dil değişince sayfa yeniden yüklenir (basit, state yönetimi gerektirmez).
export const LANG_KEY = 'ibtav_lang'
export const LANGS = ['tr', 'en', 'ar', 'de']

export function getLang() {
  const u = urlLang(); if (u) return u
  if (location.pathname !== '/' && !urlLang()) return 'tr'
  const l = (localStorage.getItem(LANG_KEY) || 'tr').toLowerCase()
  return LANGS.includes(l) ? l : 'tr'
}

export function setLang(code) {
  const l = code.toLowerCase()
  if (!LANGS.includes(l)) return
  if (l === getLang()) return
  localStorage.setItem(LANG_KEY, l)
  const c = canon()
  // Hedef dilde TR segmentlerle açılır, açılışta yerel slug'a çevrilir (main.jsx replaceState).
  window.location.href = (l === 'tr' ? '' : `/${l}`) + (l !== 'tr' && c.pathname === '/' ? '' : c.pathname) + c.search
}

// Arayüz metinleri (buton, başlık, form etiketi): kodda Türkçe yazılı, çevirileri admin/DB'de
// (site_settings 'ui_i18n', bundle.ui). Render sonrası metin düğümleri ve placeholder/aria-label/title/alt
// özellikleri birebir eşleşirse çevrilir. DB içeriği zaten çevrili geldiği için eşleşmez.
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt']
export function startUiTranslate(dict) {
  if (!dict || !Object.keys(dict).length) return
  const tx = (s) => {
    const k = s.trim(); if (!k) return null
    const v = dict[k] ?? (/[→↗]$/.test(k) ? dict[k.slice(0, -1).trim()] && dict[k.slice(0, -1).trim()] + ' ' + k.slice(-1) : null)
    return v ? s.replace(k, v) : null
  }
  const walk = (root) => {
    if (root.nodeType === 3) { const v = tx(root.nodeValue); if (v) root.nodeValue = v; return }
    if (root.nodeType !== 1 || root.closest?.('[data-no-ui-tr]')) return
    for (const a of ATTRS) { const o = root.getAttribute(a); if (o) { const v = tx(o); if (v) root.setAttribute(a, v) } }
    if (root.tagName === 'OPTION' || root.tagName === 'BUTTON' || root.firstChild) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.nodeType === 3) { const v = tx(n.nodeValue); if (v) n.nodeValue = v }
        else for (const a of ATTRS) { const o = n.getAttribute(a); if (o) { const v = tx(o); if (v) n.setAttribute(a, v) } }
      }
    }
  }
  const root = document.getElementById('root')
  walk(root)
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') walk(m.target)
      else if (m.type === 'attributes') walk(m.target)
      else m.addedNodes.forEach(walk)
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

// Dile göre URL: uygulama içinde yollar hep TR (kanonik: /haberler/x), adres çubuğunda yerel hali görünür
// (/en/news/y, /de/nachrichten/z, AR İngilizce slug). Harita bundle.routes'tan ({trSeg: yerelSeg}) gelir.
export const urlLang = () => { const s = location.pathname.split('/')[1]; return ['en', 'de', 'ar'].includes(s) ? s : null }
let fwd = {}, rev = {}
export function setRoutes(map) { fwd = map || {}; rev = Object.fromEntries(Object.entries(fwd).map(([k, v]) => [v, k])) }
const segs = (p, m) => p.split('/').map((s) => { try { s = decodeURIComponent(s) } catch {} return m[s] ? m[s] : s }).join('/')
export function localize(path) {
  const l = getLang(); if (l === 'tr') return path
  const [p, ...q] = String(path).split(/(?=[?#])/)
  return `/${l}${p === '/' ? '' : segs(p, fwd)}${q.join('')}`
}
const parse = (to) => typeof to === 'string' ? { pathname: to.split(/[?#]/)[0] || '/', search: (to.match(/\?[^#]*/) || [''])[0], hash: (to.match(/#.*/) || [''])[0] } : { pathname: '/', search: '', hash: '', ...to }
const canon = () => {
  let p = location.pathname
  if (urlLang()) p = segs(p.slice(3) || '/', rev)
  return { pathname: p || '/', search: location.search, hash: location.hash, state: history.state?.usr ?? null, key: history.state?.key || 'default' }
}
export function createLocalizedHistory() {
  let listener = null, action = 'POP'
  const href = (to) => { const t = parse(to); return localize(t.pathname) + (t.search || '') + (t.hash || '') }
  const go = (kind) => (to, state) => {
    action = kind === 'push' ? 'PUSH' : 'REPLACE'
    window.history[kind + 'State']({ usr: state, key: Math.random().toString(36).slice(2, 10) }, '', href(to))
    listener?.({ action, location: canon(), delta: 1 })
  }
  window.addEventListener('popstate', () => { action = 'POP'; listener?.({ action, location: canon(), delta: null }) })
  return {
    get action() { return action }, get location() { return canon() },
    createHref: href, createURL: (to) => new URL(href(to), location.origin), encodeLocation: (to) => parse(to),
    push: go('push'), replace: go('replace'), go: (n) => window.history.go(n),
    listen(fn) { listener = fn; return () => { listener = null } },
  }
}
