import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { nav, site, pages, news, artifacts, seo } from './content'
import { getLang, setLang, localize } from './lang'

const ABJAD = ['ا', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح', 'ط', 'ي', 'ك', 'ل']

// Hero'nun imzası: altın çizgili usturlap. Ağ (rete) ve alidat yavaşça döner.
export function Astrolabe({ className = '' }) {
  const ticks = Array.from({ length: 120 }, (_, i) => i * 3)
  const pt = (r, deg) => [200 + r * Math.cos((deg - 90) * Math.PI / 180), 200 + r * Math.sin((deg - 90) * Math.PI / 180)]
  return (
    <svg className={`astrolabe ${className}`} viewBox="0 0 400 400" aria-hidden="true">
      <g className="mater">
        <circle cx="200" cy="200" r="190" />
        <circle cx="200" cy="200" r="168" />
        <circle cx="200" cy="200" r="150" />
        {ticks.map((d) => {
          const [x1, y1] = pt(190, d)
          const [x2, y2] = pt(d % 30 === 0 ? 168 : d % 15 === 0 ? 176 : 182, d)
          return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
        {ABJAD.map((ch, i) => {
          const [x, y] = pt(159, i * 30 + 15)
          return <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central">{ch}</text>
        })}
        {/* ufuk ve almukantar çizgileri */}
        <line x1="50" y1="200" x2="350" y2="200" />
        <line x1="200" y1="50" x2="200" y2="350" />
        {[30, 55, 80, 105].map((r) => <circle key={r} cx="200" cy={200 + r * 0.45} r={r} className="faint" />)}
      </g>
      <g className="rete">
        <circle cx="200" cy="170" r="104" />
        <circle cx="200" cy="200" r="138" className="faint" />
        {[0, 52, 118, 170, 228, 290].map((d, i) => {
          const [x, y] = pt(i % 2 ? 128 : 112, d)
          const [cx, cy] = pt(70, d + 25)
          return <path key={d} d={`M200 200 Q${cx} ${cy} ${x} ${y}`} />
        })}
        {[0, 52, 118, 170, 228, 290].map((d, i) => {
          const [x, y] = pt(i % 2 ? 128 : 112, d)
          return <circle key={'s' + d} cx={x} cy={y} r="3.5" className="star" />
        })}
      </g>
      <g className="alidade">
        <line x1="200" y1="14" x2="200" y2="386" />
        <circle cx="200" cy="200" r="7" />
      </g>
    </svg>
  )
}

const LANGS = [
  { code: 'TR', label: 'Türkçe' },
  { code: 'EN', label: 'English' },
  { code: 'DE', label: 'Deutsch' },
  { code: 'AR', label: 'العربية' },
]

// Açılır-kapanır dil seçici: buton tıklanınca listeyi gösterir/gizler, dışarı tıklayınca kapanır.
function LangMenu() {
  const [lang] = useState(() => getLang().toUpperCase())
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [open])

  return (
    <div className="lang" onClick={(e) => e.stopPropagation()}>
      <button
        type="button" className="lang-toggle" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {lang} <span aria-hidden="true" className="lang-caret">▾</span>
      </button>
      {open && (
        <ul className="lang-menu" role="listbox">
          {LANGS.map((l) => (
            <li key={l.code}>
              <button
                type="button" role="option" aria-selected={lang === l.code}
                onClick={() => { setOpen(false); setLang(l.code) }}
              >
                {l.code} <span>{l.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Menü öğesi bağlantı yardımcıları (internal: /grup/slug, module: site içi yol, external: serbest adres)
const inLoc = (loc) => (it) => !it.location || it.location.includes(loc)
const navHref = (g, it) => it.linkType === 'internal' || !it.linkType ? `/${g.key}/${it.slug}` : it.url
function NavItemLink({ g, it }) {
  const href = navHref(g, it)
  const blank = it.target === '_blank'
  if (it.linkType === 'external' || /^(https?:|mailto:|tel:)/i.test(href))
    return <a href={href} {...(blank ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{it.label}</a>
  return <Link to={href} {...(blank ? { target: '_blank', rel: 'noopener' } : {})}>{it.label}</Link>
}

export function Header() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  useEffect(() => { setOpen(false); setSearchOpen(false); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    navigator.sendBeacon?.('/api/track', new Blob([JSON.stringify({ path: pathname, referrer: document.referrer })], { type: 'application/json' }))
  }, [pathname])
  const hdr = useRef(null)
  useLayoutEffect(() => {
    const h = hdr.current, inner = h.firstElementChild
    const fit = () => {
      h.classList.remove('is-compact')
      const over = window.innerWidth <= 1100 || inner.scrollWidth > inner.clientWidth + 1
        || [...h.querySelectorAll('.nav-list > li')].some((li) => li.offsetTop !== h.querySelector('.nav-list > li').offsetTop)
      h.classList.toggle('is-compact', over)
    }
    fit(); document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <header className="header" ref={hdr}>
      <div className="header-inner">
        <Link to="/" className="brand" aria-label={`${site.name} ana sayfa`}>
          <span className="brand-mark" aria-hidden="true"><img src={site.logo || '/img/logo.webp'} alt="" width="48" height="48" /></span>
          <span className="brand-text">
            <span>{site.brandKicker ?? 'Prof. Dr. Fuat Sezgin'}</span>
            <strong>{site.name}</strong>
          </span>
        </Link>
        <button className="menu-toggle" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
          {open ? 'Kapat' : 'Menü'}
        </button>
        <nav id="main-nav" className={`nav ${open ? 'is-open' : ''}`} aria-label="Ana menü">
          <ul className="nav-list">
            {nav.map((g) => {
              const items = g.items.filter(inLoc('header'))
              if (!items.length) return null
              // Tek öğeli ve etiketi grupla aynı olan grup = düz üst menü linki (örn. Haberler, İletişim)
              const single = items.length === 1 && items[0].label === g.label
              const first = items[0]
              return (
                <li key={g.key} className="nav-item">
                  {first.linkType === 'external' ? (
                    <a className="nav-link" href={first.url} {...(first.target === '_blank' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{g.label}</a>
                  ) : (
                  <NavLink to={navHref(g, first)} target={first.target === '_blank' ? '_blank' : undefined}
                    className={() => pathname.startsWith(`/${g.key}`) || (first.linkType === 'module' && pathname.startsWith(first.url)) ? 'nav-link active' : 'nav-link'}>
                    {g.label}
                  </NavLink>
                  )}
                  {!single && (
                    <ul className="dropdown">
                      {items.map((it) => (
                        <li key={it.slug || it.url}>
                          <NavItemLink g={g} it={it} />
                          {it.children?.length > 0 && (
                            <ul className="dropdown-sub">
                              {it.children.filter(inLoc('header')).map((c) => <li key={c.slug || c.url}><NavItemLink g={g} it={c} /></li>)}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="nav-tools">
            <LangMenu />
            <button type="button" className="search-toggle" aria-label="Ara" aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
            </button>
          </div>
        </nav>
      </div>
      {searchOpen && <SearchPanel onClose={() => setSearchOpen(false)} />}
    </header>
  )
}

// "Her gün 09.00–16.30" → "her gün 09:00–16:30" (saat ayıracı iki nokta, "her gün" küçük harf)
const fmtHours = (s) => s.replace(/\b(\d{1,2})\.(\d{2})\b/g, '$1:$2').replace(/Her Gün|Her gün|HER GÜN/g, 'her gün')

// Sosyal medya simgeleri: adresler admin > Genel Ayarlar > Sosyal medya'dan gelir, adresi boş olan görünmez.
const SOCIAL_ICONS = {
  instagram: <path fillRule="evenodd" d="M6 2h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4ZM9 5a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4V9a4 4 0 0 0-4-4ZM9 6.400h6A2.600 2.600 0 0 1 17.600 9v6a2.600 2.600 0 0 1-2.600 2.600H9A2.600 2.600 0 0 1 6.400 15V9A2.600 2.600 0 0 1 9 6.400ZM12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400Zm0 1.400a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600ZM15.900 7.300a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600Z" />,
  youtube: <path fillRule="evenodd" d="M5 4h14a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM9.800 8.300v7.400L16 12Z" />,
  x: <path fillRule="evenodd" d="M17.800 3h3.100l-6.800 7.700L22 21h-6.200l-4.900-6.400L5.300 21H2.200l7.200-8.300L1.900 3h6.400l4.400 5.800ZM16.700 19.200h1.700L7.400 4.700H5.500Z" />,
  facebook: <path d="M13.700 21.500v-8.600h2.900l.5-3.500h-3.400V7.200c0-1 .3-1.700 1.800-1.700h1.800V2.400a24 24 0 0 0-2.700-.2c-2.700 0-4.500 1.600-4.500 4.600v2.600h-3v3.500h3v8.600Z" />,
  linkedin: <path d="M3 8.800h3.900V21H3ZM5 3a2.200 2.200 0 1 1 0 4.400A2.200 2.200 0 0 1 5 3Zm4.400 5.800h3.700v1.700c.5-1 1.800-2 3.700-2 3.900 0 4.700 2.500 4.700 5.900V21h-3.900v-5.900c0-1.400 0-3.200-2-3.200s-2.300 1.500-2.300 3.100v6H9.400Z" />,
  tiktok: <path d="M16.500 2h-3.400v13.500a2.900 2.900 0 1 1-2.900-2.900c.3 0 .6 0 .9.100V9.200a6.400 6.400 0 1 0 5.400 6.300V8.600a8 8 0 0 0 4.600 1.500V6.700a4.700 4.700 0 0 1-4.600-4.700Z" />,
  web: <g fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9.500" /><path d="M2.500 12h19M12 2.500c5 5.500 5 13.500 0 19M12 2.500c-5 5.500-5 13.500 0 19" /></g>,
}
export function SocialLinks({ className = '' }) {
  const list = (site.social || []).filter((s) => /^https?:\/\//.test(s.href || ''))
  if (!list.length) return null
  return (
    <div className={`social-links ${className}`}>
      {list.map((s) => {
        const name = s.label === 'Web' ? 'Web sitesi' : s.label
        return (
          <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">{SOCIAL_ICONS[String(s.label).toLowerCase()] || SOCIAL_ICONS.web}</svg>
          </a>
        )
      })}
    </div>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="girih-band" aria-hidden="true" />
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-logo-row" aria-label={`${site.name} ana sayfa`}>
            <span className="footer-logo"><img src={site.logo || '/img/logo.webp'} alt="" loading="lazy" /></span>
            <span className="footer-brand-text">
              <small>{site.footerBrandTop ?? 'Prof. Dr. Fuat Sezgin'}</small>
              <b>{site.name}</b>
            </span>
          </Link>
          {site.footerText && <p className="footer-text">{site.footerText}</p>}
        </div>
        {nav.map((g) => ({ g, items: g.items.filter(inLoc('footer')) })).filter((x) => x.items.length > 1).slice(0, 3).map(({ g, items }) => (
          <div key={g.key}>
            <h2 className="footer-h">{g.label}</h2>
            <ul className="footer-links">
              {items.slice(0, 6).map((it) => <li key={it.slug || it.url}><NavItemLink g={g} it={it} /></li>)}
            </ul>
          </div>
        ))}
        <div className="footer-contact">
          <h2 className="footer-h">İletişim</h2>
          <address>
            {site.address}<br />
            <a href={`tel:${(site.phone || '').replace(/\s/g, '')}`}>{site.phone}</a><br />
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </address>
          {site.hours && <p className="muted-light">{fmtHours(site.hours)}</p>}
        </div>
      </div>
      <div className="footer-bottom">
        <span>{site.copyright || `© ${new Date().getFullYear()} ${site.short}. Tüm hakları saklıdır.`}</span>
        <span className="footer-social">
          <SocialLinks />
          <Link to="/kvkk">KVKK aydınlatma metni</Link>
        </span>
      </div>
    </footer>
  )
}

// Ana sayfanın büyük tanıtım slider'ı. Birkaç saniyede bir otomatik ilerler, ok ve noktalarla da kontrol edilebilir.
export function HeroSlider({ slides, interval = 5000 }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (slides.length < 2) return
    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), interval)
    return () => clearInterval(id)
  }, [slides.length, interval])

  const go = (i) => setIndex((i + slides.length) % slides.length)

  return (
    <section className="hero hero-slider" aria-roledescription="carousel" aria-label="Tanıtım slaytları">
      <SocialLinks className="on-hero" />
      {slides.map((slide, i) => (
        <div
          key={slide.img} className={`hero-slide ${i === index ? 'is-active' : ''}`}
          style={{ '--slide-img': `url(${slide.img})` }}
          aria-hidden={i === index ? undefined : true}
        >
          <div className="hero-inner">
            <div className="hero-copy">
              <p className="hero-kicker">{slide.kicker}</p>
              <h1>{slide.title}</h1>
              <p className="hero-lead">{slide.lead}</p>
              <div className="hero-actions">
                {slide.actions.map((a) => (
                  <Link key={a.label} to={a.to} className={`btn btn-${a.variant === 'ghost' ? 'ghost' : 'gold'}`}>{a.label}</Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
      {slides.length > 1 && (
        <>
          <div className="hero-dots" role="tablist" aria-label="Slayt seçimi">
            {slides.map((slide, i) => (
              <button
                key={slide.img} type="button" role="tab" aria-selected={i === index} aria-label={`${i + 1}. slayt`}
                className={i === index ? 'is-active' : ''} onClick={() => go(i)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

const POPUP_SESSION_KEY = 'ibtav-news-popup-shown'

// Admin'den yönetilen popup: görsel, editör metni veya haber listesi. Cihaza uyan ilk popup gösterilir.
export function SitePopup({ popups }) {
  const [p, setP] = useState(null)
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 768px)').matches
    const pick = (popups || []).find((x) => x.device === 'all' || x.device === (mobile ? 'mobile' : 'desktop'))
    if (!pick || (pick.rule !== 'always' && sessionStorage.getItem(`${POPUP_SESSION_KEY}-${pick.id}`))) return
    const t = setTimeout(() => setP(pick), 400)
    return () => clearTimeout(t)
  }, [popups])
  useEffect(() => {
    if (!p) return
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!p) return null
  const close = () => { sessionStorage.setItem(`${POPUP_SESSION_KEY}-${p.id}`, '1'); setP(null) }
  if (p.type === 'news') return <NewsPopup items={p.items} title={p.title} always onClose={close} />
  const external = /^https?:\/\//i.test(p.link || '')
  const wrap = (child) => !p.link ? child
    : external || p.target === '_blank'
      ? <a href={p.link} target={p.target} rel="noopener noreferrer" onClick={close}>{child}</a>
      : <Link to={p.link} onClick={close}>{child}</Link>
  return (
    <div className="popup-overlay" role="dialog" aria-modal="true" aria-label={p.title || 'Duyuru'} onClick={close}>
      <div className={`popup ${p.type === 'image' ? 'popup-image' : ''}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="popup-close" aria-label="Kapat" onClick={close}>✕</button>
        {p.type === 'image'
          ? wrap(<img src={p.image} alt={p.title || ''} />)
          : <>{p.title && <h2>{p.title}</h2>}<Html html={p.html} className="popup-body" />{p.link && wrap(<span className="link">Devamı</span>)}</>}
      </div>
    </div>
  )
}

// Sayfa ilk açıldığında haberler/duyuruları öne çıkaran popup. Oturum başına bir kez gösterilir.
export function NewsPopup({ items, title = 'Haberler ve duyurular', always = false, onClose }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!always && sessionStorage.getItem(POPUP_SESSION_KEY)) return
    const t = setTimeout(() => setVisible(true), 400)
    return () => clearTimeout(t)
  }, [])

  const close = () => {
    setVisible(false)
    sessionStorage.setItem(POPUP_SESSION_KEY, '1')
    onClose?.()
  }

  if (!visible || !items?.length) return null

  return (
    <div className="popup-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={close}>
      <div className="popup" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="popup-close" aria-label="Kapat" onClick={close}>✕</button>
        <h2>{title}</h2>
        <ul className="popup-list">
          {items.map((n) => (
            <li key={n.slug}>
              <p className="meta">{[n.tag, formatDate(n.date)].filter(Boolean).join(", ")}</p>
              <Link to={`/haberler/${n.slug}`} onClick={close}>{n.title}</Link>
            </li>
          ))}
        </ul>
        <Link to="/haberler" className="link" onClick={close}>Tüm haberler</Link>
      </div>
    </div>
  )
}

// Ana sayfadaki haber kartlarını yan yana dizen, ok ile kaydırılabilen slider.
// Ok butonu yok; kartlar dokunma/trackpad ile yatay kaydırılır.
export function NewsSlider({ items, interval = 4000 }) {
  const track = useRef(null)
  const [paused, setPaused] = useState(false)

  // Kartları birkaç saniyede bir sağa kaydırır, sona gelince başa döner. Fare üstündeyken durur.
  useEffect(() => {
    if (paused) return
    const id = setInterval(() => {
      const el = track.current
      if (!el) return
      const step = (el.querySelector('.news-card')?.offsetWidth || 300) + 24
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 5
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: 'smooth' })
    }, interval)
    return () => clearInterval(id)
  }, [paused, interval])

  return (
    <div className="news-slider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <ul className="news-track" ref={track}>
        {items.map((n) => (
          <li key={n.slug} className="news-card">
            <Link to={`/haberler/${n.slug}`}>
              <Figure src={n.img} ratio="4/3" />
              <p className="meta">{[n.tag, formatDate(n.date)].filter(Boolean).join(", ")}</p>
              <h3>{n.title}</h3>
              <p>{stripTags(n.summary)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Haber detayındaki görsel galerisi. Küçük resme tıklanınca aynı görsel büyük (lightbox) açılır;
// lightbox içinde oklarla galeri içinde ilerlenebilir, dışarı tıklayınca veya Esc ile kapanır.
export function ImageGallery({ images, alt = '' }) {
  const [openAt, setOpenAt] = useState(null)

  useEffect(() => {
    if (openAt === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenAt(null)
      if (e.key === 'ArrowRight') setOpenAt((i) => (i + 1) % images.length)
      if (e.key === 'ArrowLeft') setOpenAt((i) => (i - 1 + images.length) % images.length)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openAt, images.length])

  if (!images?.length) return null

  return (
    <>
      <div className="gallery-grid" role="list" aria-label="Haber galerisi">
        {images.map((src, i) => (
          <button key={src + i} type="button" className="gallery-thumb" onClick={() => setOpenAt(i)} aria-label={`Görseli büyüt, ${i + 1}. görsel`}>
            <Figure src={src} alt={alt} ratio="4/3" />
          </button>
        ))}
      </div>
      {openAt !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Görsel büyütme" onClick={() => setOpenAt(null)}
          onTouchStart={(e) => { e.currentTarget.dataset.x = e.touches[0].clientX }}
          onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - Number(e.currentTarget.dataset.x); if (Math.abs(d) > 50 && images.length > 1) setOpenAt((i) => (i + (d < 0 ? 1 : -1) + images.length) % images.length) }}>
          {images.length > 1 && <span className="lightbox-count">{openAt + 1} / {images.length}</span>}
          <button type="button" className="lightbox-close" aria-label="Kapat" onClick={() => setOpenAt(null)}>✕</button>
          {images.length > 1 && (
            <button
              type="button" className="lightbox-nav lightbox-nav-prev" aria-label="Önceki görsel"
              onClick={(e) => { e.stopPropagation(); setOpenAt((i) => (i - 1 + images.length) % images.length) }}
            >‹</button>
          )}
          <img src={images[openAt]} alt={alt} onClick={(e) => e.stopPropagation()} />
          {images.length > 1 && (
            <button
              type="button" className="lightbox-nav lightbox-nav-next" aria-label="Sonraki görsel"
              onClick={(e) => { e.stopPropagation(); setOpenAt((i) => (i + 1) % images.length) }}
            >›</button>
          )}
        </div>
      )}
    </>
  )
}

// Görsel yokken kullanılan girih desenli yer tutucu. CMS'ten src gelince gerçek görsel gösterilir.
export function Figure({ src, alt = '', label, ratio = '4/3', className = '' }) {
  return (
    <div className={`figure ${className}`} style={{ aspectRatio: ratio }}>
      {src ? <img src={src} alt={alt} loading="lazy" /> : <span className="figure-label">{label}</span>}
    </div>
  )
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Site genelinde arama: sayfalar, haberler ve müze eserleri içinde metin arar.
const norm = (s) => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const flat = (v) => typeof v === 'string' ? stripTags(v) : Array.isArray(v) ? v.map(flat).join(' ') : v && typeof v === 'object' ? Object.values(v).map(flat).join(' ') : ''
// İçerik açılışta API'den doldurulduğu için indeks ilk aramada (lazy) kurulur
let _idx
const getSearchIndex = () => _idx ||= [
  ...nav.flatMap((g) => g.items.filter((it) => it.linkType !== 'external').map((it) => {
    const p = pages[g.key]?.[it.slug] || {}
    return { title: p.title || it.label, type: g.label, to: navHref(g, it), text: flat([it.label, p]) }
  })),
  ...news.map((n) => ({ title: n.title, type: 'Haber', to: `/haberler/${n.slug}`, text: flat([n.title, n.tag, n.summary, n.body, n.html]) })),
  ...artifacts.map((a) => ({ title: a.title, type: 'Müze eseri', to: '/muze/eserler', text: flat([a.title, a.cat, a.era]) })),
  { title: 'İletişim', type: 'Sayfa', to: '/iletisim', text: flat(['iletişim adres telefon e-posta', site.address, site.phone, site.email]) },
]

export function SearchPanel({ onClose }) {
  const [q, setQ] = useState('')
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const words = norm(q).split(/\s+/).filter(Boolean)
  const results = words.length ? getSearchIndex().filter((r) => { const t = norm(r.title + ' ' + r.text); return words.every((w) => t.includes(w)) }).slice(0, 12) : []
  return (
    <div className="search-panel" role="search">
      <div className="search-box">
        <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sitede ara: Fuat Sezgin, usturlap, burs..." aria-label="Sitede ara" />
        <button type="button" className="search-close" onClick={onClose} aria-label="Aramayı kapat">×</button>
      </div>
      {words.length > 0 && (
        <ul className="search-results">
          {results.length ? results.map((r) => (
            <li key={r.to + r.title}><Link to={r.to} onClick={onClose}><span>{r.type}</span>{r.title}</Link></li>
          )) : <li className="search-empty">Sonuç bulunamadı.</li>}
        </ul>
      )}
    </div>
  )
}

// Görsel slider'ı (eserler, haberler, sayfa galerisi): parmakla kaydırılır, otomatik ilerler, nokta/ok ile gezilir.
export function WorkSlider({ images, alt = '', interval = 4000, className = '' }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const track = useRef(null)
  const n = images.length
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const go = (k) => {
    const el = track.current
    if (!el) return
    const next = (k + n) % n
    el.scrollTo({ left: next * el.clientWidth, behavior: Math.abs(next - i) === 1 && !calm() ? 'smooth' : 'instant' })
  }
  useEffect(() => {
    if (n < 2 || paused || calm()) return
    const t = setTimeout(() => go(i + 1), interval)
    return () => clearTimeout(t)
  }, [n, interval, i, paused])
  return (
    <div className={`work-slider ${className}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)} onTouchCancel={() => setPaused(false)}>
      <div className="ws-track" dir="ltr" ref={track} onScroll={(e) => setI(Math.min(n - 1, Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1))))}>
        {images.map((src, k) => <img key={src + k} src={src} alt={k === i ? alt : ''} loading="lazy" draggable="false" />)}
      </div>
      {n > 1 && (
        <>
          <button type="button" className="ws-nav prev" onClick={() => go(i - 1)} aria-label="Önceki görsel">‹</button>
          <button type="button" className="ws-nav next" onClick={() => go(i + 1)} aria-label="Sonraki görsel">›</button>
          <div className="ws-dots">{images.map((_, k) => <button type="button" key={k} className={k === i ? 'on' : ''} onClick={() => go(k)} aria-label={`${k + 1}. görsel`} />)}</div>
        </>
      )}
    </div>
  )
}

// Kitap kartları: üstte resim, yatay otomatik kayan şerit (fare üstündeyken durur).
export const bookSlug = (t) => t.toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

export function BookSlider({ items, base, interval = 3500 }) {
  const track = useRef(null)
  const [paused, setPaused] = useState(false)
  const [active, setActive] = useState(0)
  const loop = [...items, ...items, ...items]
  const move = (dir) => {
    const el = track.current
    if (!el) return
    const step = (el.querySelector('li')?.offsetWidth || 260) + 20
    const third = el.scrollWidth / 3
    if (el.scrollLeft >= third * 2 - 5) el.scrollLeft -= third
    if (el.scrollLeft < 5) el.scrollLeft += third
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }
  useEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = el.scrollWidth / 3
  }, [items])
  useEffect(() => {
    if (paused) return
    const id = setInterval(() => move(1), interval)
    return () => clearInterval(id)
  }, [paused, interval])
  return (
    <div className="book-slider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <ul className="book-track" ref={track} onScroll={(e) => { const el = e.currentTarget; const step = (el.querySelector('li')?.offsetWidth || 260) + 20; setActive(Math.round(el.scrollLeft / step) % items.length) }}>
        {loop.map((d, i) => (
          <li key={i} aria-hidden={i < items.length || i >= items.length * 2 || undefined}>
            <Link to={`${base}/${bookSlug(d.title)}`} tabIndex={i < items.length || i >= items.length * 2 ? -1 : undefined}>
              {d.img && <img src={d.img} alt="" loading="lazy" />}
              <div>
                <h3 title={d.title}>{d.title}</h3>
                {d.meta && <p className="meta">{d.meta}</p>}
                <p>{d.text}</p>
                <span className="more">Detaylı bilgi →</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="book-dots">
        {items.map((d, i) => (
          <button key={i} type="button" className={i === active ? 'on' : ''} aria-label={`${i + 1}. kitap`} onClick={() => { const el = track.current; const step = (el.querySelector('li')?.offsetWidth || 260) + 20; el.scrollTo({ left: (items.length + i) * step, behavior: 'smooth' }) }} />
        ))}
      </div>
    </div>
  )
}

/* ---------- Zengin metin + SEO ---------- */

const ALLOWED = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG', 'FIGURE', 'FIGCAPTION', 'HR', 'SPAN', 'SUB', 'SUP', 'DIV', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'PRE', 'CODE', 'MARK'])
const SAFE_STYLE = /^(\s*(text-align:\s*(left|center|right|justify)|(background-)?color:\s*(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)))\s*;?)+$/i
// Admin RTE çıktısı: izinli etiketler dışında her şeyi açar, tüm on* ve javascript: değerlerini atar.
export function sanitizeHtml(html) {
  if (!html || typeof document === 'undefined') return ''
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const walk = (el) => {
    for (const c of [...el.children]) {
      if (!ALLOWED.has(c.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(c.tagName)) { c.remove(); continue }
        walk(c); c.replaceWith(...c.childNodes); continue
      }
      for (const a of [...c.attributes]) {
        const ok = (c.tagName === 'A' && ['href', 'target', 'rel'].includes(a.name)) || (c.tagName === 'IMG' && ['src', 'alt'].includes(a.name)) || (a.name === 'style' && SAFE_STYLE.test(a.value)) || (['TD', 'TH'].includes(c.tagName) && ['colspan', 'rowspan'].includes(a.name) && /^\d{1,2}$/.test(a.value))
        if (!ok || /^(javascript|data|vbscript):/i.test(a.value.replace(/[\s\u0000-\u001f]/g, '')) && a.name !== 'alt') c.removeAttribute(a.name)
      }
      if (c.tagName === 'A' && c.getAttribute('target') === '_blank') c.setAttribute('rel', 'noopener noreferrer')
      if (c.tagName === 'IMG') c.setAttribute('loading', 'lazy')
      walk(c)
    }
  }
  walk(doc.body.firstChild)
  return doc.body.firstChild.innerHTML
}

export function stripTags(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() }

export function Html({ html, className, as: Tag = 'div' }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
}

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!value) { el?.remove(); return }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', value)
}
function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`)
  if (!href) { el?.remove(); return }
  if (!el) { el = document.createElement('link'); el.rel = rel; document.head.appendChild(el) }
  el.href = href
}

// Sayfa bazlı SEO: kayıttaki seo alanları > sayfa başlığı/özeti > Admin varsayılanları.
export function useSeo({ title, description, image, keywords, canonical, noindex, type = 'website', ld } = {}) {
  const loc = useLocation()
  useEffect(() => {
    const d = seo
    const base = (d.siteUrl || window.location.origin).replace(/\/$/, '')
    const t = title ? (d.titleTemplate || '%s').replace('%s', title) : (d.defaultTitle || site.name)
    const desc = stripTags(description || d.defaultDescription).slice(0, 300)
    const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : base + (u.startsWith('/') ? u : `/${u}`))
    const img = abs(image || d.ogImage)
    const url = canonical || base + localize(loc.pathname)
    document.title = t
    setMeta('name', 'description', desc)
    setMeta('name', 'keywords', keywords || d.defaultKeywords)
    setMeta('name', 'robots', noindex || d.noindexSite ? 'noindex, nofollow' : '')
    setMeta('name', 'theme-color', d.themeColor)
    setMeta('name', 'google-site-verification', d.googleVerification)
    setMeta('name', 'msvalidate.01', d.bingVerification)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:title', t)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:image', img)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:locale', d.ogLocale)
    setMeta('property', 'og:site_name', site.name)
    setMeta('name', 'twitter:card', img ? 'summary_large_image' : 'summary')
    setMeta('name', 'twitter:site', d.twitterHandle)
    setLink('canonical', url)
    // JSON-LD (schema.org): kurum + sayfaya özel öğeler. Bot'lar için aynısı sunucuda da üretilir (backend/src/seo-meta.js).
    const sameAs = (site.social || []).map((s) => s.href).filter((h) => /^https?:\/\//.test(h || ''))
    const org = { '@type': d.orgType || 'NGO', '@id': `${base}/#org`, name: site.name, url: base + '/', logo: abs(site.logo || '/img/logo.webp'),
      email: site.email || undefined, telephone: site.phone || undefined, foundingDate: d.foundingDate || undefined, sameAs: sameAs.length ? sameAs : undefined }
    const crumbs = { '@type': 'BreadcrumbList', itemListElement: [{ name: site.short || site.name, path: '/' }, ...(title && loc.pathname !== '/' ? [{ name: title, path: loc.pathname }] : [])]
      .map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: base + c.path })) }
    const graph = noindex ? null : [org, crumbs, ...(ld || []).map((x) => (typeof x === 'function' ? x(base, abs) : x))]
    let s = document.getElementById('ld-json')
    if (!graph) s?.remove()
    else {
      if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld-json'; document.head.appendChild(s) }
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    }
  }, [title, description, image, keywords, canonical, noindex, type, loc.pathname]) // ld: sayfa kimliği (pathname/title) değişince yenilenir
}
