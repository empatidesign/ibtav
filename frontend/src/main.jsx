import React from 'react'
import ReactDOM from 'react-dom/client'
import { unstable_HistoryRouter as HistoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { Footer, Header } from './components'
import { Contact, Donate, Home, Kvkk, NewsDetail, NewsList, NotFound, SectionPage, BookDetail } from './pages'
import { Events, EventDetail, Gallery, AlbumDetail, Documents, People, Search } from './extra'
import './styles.css'
import * as content from './content'

import { getLang, startUiTranslate, setRoutes, localize, createLocalizedHistory } from './lang'
let uiDict = {}

// Tüm içerik admin panelden (DB): API'den çekip content.js iskeletini doldur. API yoksa bakım mesajı gösterilir.
let loadFailed = false
async function hydrate() {
  const lang = getLang()
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  try {
    const r = await fetch(`/api/public/bundle?lang=${lang}`, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) { loadFailed = true; return }
    const d = await r.json()
    uiDict = d.ui || {}
    setRoutes(d.routes)
    { const c = createLocalizedHistory().location, u = localize(c.pathname) + c.search + c.hash; if (u !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', u) }
    Object.assign(content.site, d.site)
    const CSSV = { lapis: '--lapis', lapis2: '--lapis-2', lapisDeep: '--lapis-deep', gold: '--gold', goldSoft: '--gold-soft', cream: '--cream', ink: '--ink' }
    for (const [k, v] of Object.entries(d.site?.colors || {})) {
      if (CSSV[k] && /^#[0-9a-f]{6}$/i.test(v)) document.documentElement.style.setProperty(CSSV[k], v)
    }
    const L = d.site?.layout || {}, rs = document.documentElement.style, px = (n, lo, hi) => Number.isFinite(+n) && +n >= lo && +n <= hi ? `${+n}px` : null
    if (px(L.pageWidth, 800, 2400)) rs.setProperty('--page-w', px(L.pageWidth, 800, 2400))
    if (px(L.navPad, 0, 40)) rs.setProperty('--nav-pad', px(L.navPad, 0, 40))
    if (px(L.navFont?.[lang], 10, 24)) rs.setProperty('--nav-font', px(L.navFont[lang], 10, 24))
    if (d.site?.favicon && /^\/uploads\//.test(d.site.favicon)) {
      const l = document.querySelector('link[rel="icon"]'); l.href = d.site.favicon; l.removeAttribute('type')
    }
    if (d.seo) Object.assign(content.seo, Object.fromEntries(Object.entries(d.seo).filter(([, v]) => v !== '')))
    if (content.seo.gaId && /^G-[A-Z0-9]+$/.test(content.seo.gaId)) {
      const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${content.seo.gaId}`; document.head.appendChild(s)
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments) }
      window.gtag('js', new Date()); window.gtag('config', content.seo.gaId)
    }
    if (content.seo.gtmId && /^GTM-[A-Z0-9]+$/.test(content.seo.gtmId)) {
      window.dataLayer = window.dataLayer || []; window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
      const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${content.seo.gtmId}`; document.head.appendChild(s)
    }
    for (const k of ['nav', 'news', 'artifacts', 'museumCategories', 'heroSlides', 'stats', 'home']) {
      if (Array.isArray(d[k])) content[k].splice(0, content[k].length, ...d[k])
    }
    Object.assign(content.pages, d.pages || {})
    Object.assign(content.museumCategoryImages, d.museumCategoryImages || {})
    content.popup.current = d.popups || (d.popup ? [d.popup] : [])
  } catch { loadFailed = true }
}

function Layout() {
  return (
    <>
      <a href="#main" className="skip">İçeriğe geç</a>
      <Header />
      <main id="main"><Outlet /></main>
      <Footer />
    </>
  )
}

hydrate().then(() => ReactDOM.createRoot(document.getElementById('root')).render(loadFailed ? (
  <p style={{ padding: '4rem 1rem', textAlign: 'center', fontFamily: 'sans-serif' }}>Site şu anda güncelleniyor. Lütfen birkaç dakika sonra tekrar deneyin.</p>
) : (
  <React.StrictMode>
    <HistoryRouter history={createLocalizedHistory()}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="haberler" element={<NewsList />} />
          <Route path="haberler/:slug" element={<NewsDetail />} />
          <Route path="iletisim" element={<Contact />} />
          <Route path="bagis" element={<Donate />} />
          <Route path="kvkk" element={<Kvkk />} />
          <Route path="etkinlikler" element={<Events />} />
          <Route path="etkinlikler/:slug" element={<EventDetail />} />
          <Route path="galeri" element={<Gallery />} />
          <Route path="galeri/:slug" element={<AlbumDetail />} />
          <Route path="belgeler" element={<Documents />} />
          <Route path="kurullar" element={<People />} />
          <Route path="arama" element={<Search />} />
          <Route path=":group/:slug" element={<SectionPage />} />
          <Route path=":group/:slug/:book" element={<BookDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HistoryRouter>
  </React.StrictMode>
))).then(() => startUiTranslate(uiDict))
