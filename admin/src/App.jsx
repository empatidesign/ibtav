// Uygulama kökü: router, korumalı rotalar, sidebar layout.
import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, hasPerm } from './auth.jsx'
import { api } from './api.js'
import { Login, ResetPassword, useBrand } from './Login.jsx'
import { CrudPage } from './CrudPage.jsx'
import { MediaPage } from './MediaPage.jsx'
import { ContactMessagesPage } from './ContactMessagesPage.jsx'
import { AuditLogPage } from './AuditLogPage.jsx'
import { ChangePasswordPage } from './ChangePasswordPage.jsx'
import { StatsPage } from './StatsPage.jsx'
import { SiteSettingsPage, SeoSettingsPage, MailSettingsPage, UiStringsPage, I18nSettingsPage } from './SettingsPages.jsx'
import { NavPage } from './NavPage.jsx'
import RolesPage from './RolesPage.jsx'
import {
  newsConfig, newsCategoriesConfig, bannersConfig, popupsConfig, homeSectionsConfig,
  pageTypesConfig, pagesConfig, usersConfig, fetchPageTypes,
  worksConfig, artifactsConfig, categoriesConfig, eventsConfig, albumsConfig, documentsConfig, peopleConfig,
} from './modules.jsx'

function ProtectedRoute({ perm, children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="loading-box">Yükleniyor…</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (perm && !hasPerm(user, perm)) return <div className="card"><div className="empty-state">Bu sayfaya erişim yetkiniz yok.</div></div>
  return children
}

// İzin kapısı: yetkisiz kullanıcı sayfayı görmez (backend de 403 verir). quiet: hiçbir şey göstermez.
function Gate({ perm, quiet, children }) {
  const { user } = useAuth()
  if (hasPerm(user, perm)) return children
  return quiet ? null : <div className="card"><div className="empty-state">Bu sayfaya erişim yetkiniz yok.</div></div>
}

// /pages rotası: önce sayfa türlerini (page_types) yükler, sonra pagesConfig'e verir.
function PagesRoute() {
  const [pageTypes, setPageTypes] = useState(null)
  useEffect(() => { fetchPageTypes().then(setPageTypes).catch(() => setPageTypes([])) }, [])
  if (pageTypes === null) return <div className="loading-box">Yükleniyor…</div>
  return <CrudPage config={pagesConfig(pageTypes)} />
}

// Metronic tarzı satır içi ikonlar (Keenthemes duotone benzeri, stroke tabanlı).
const ICONS = {
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  news: 'M4 4h13v16H6a2 2 0 0 1-2-2V4zm13 4h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3',
  page: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zM20 17v5H6.5A2.5 2.5 0 0 1 4 19.5',
  museum: 'M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-7 10 7z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01',
  layers: 'M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  image: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
  popup: 'M3 4h18v14H3zM8 21h8M7 9h10M7 13h6',
  home: 'M3 10 12 3l9 7v11H3zM9 21v-7h6v7',
  menu: 'M3 6h18M3 12h18M3 18h12',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  mail: 'M4 4h16v16H4zM4 6l8 7 8-7',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  key: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zM15.5 7.5l3 3L22 7l-3-3',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
}
export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name] || ICONS.grid} />
    </svg>
  )
}

const NAV_GROUPS = [
  // Kullanım sıklığına göre: günlük içerik işleri üstte, nadiren dokunulan sistem ayarları en altta.
  { label: 'Genel', items: [
    { to: '/', label: 'Kontrol Paneli', icon: 'grid' },
    { to: '/stats', label: 'Ziyaretçi Raporu', icon: 'chart', perm: 'stats.view' },
    { to: '/messages', label: 'Gelen Mesajlar', icon: 'mail', perm: 'messages.view' },
  ]},
  { label: 'Haberler', items: [
    { to: '/news', label: 'Haberler', icon: 'news', perm: 'news.view' },
    { to: '/news-categories', label: 'Haber Kategorileri', icon: 'tag', perm: 'news.view' },
  ]},
  { label: 'Sayfalar', items: [
    { to: '/pages', label: 'Sayfalar', icon: 'page', perm: 'pages.view' },
    { to: '/page-types', label: 'Sayfa Türleri', icon: 'layers', perm: 'page_types.view' },
  ]},
  { label: 'Müze & Yayınlar', items: [
    { to: '/artifacts', label: 'Müze Eserleri', icon: 'museum', perm: 'artifacts.view' },
    { to: '/categories', label: 'Müze Kategorileri', icon: 'tag', perm: 'categories.view' },
    { to: '/works', label: 'Eserler & Yayınlar', icon: 'book', perm: 'works.view' },
    { to: '/documents', label: 'Belgeler & Raporlar', icon: 'page', perm: 'documents.view' },
  ]},
  { label: 'Etkinlik & Galeri', items: [
    { to: '/events', label: 'Etkinlikler', icon: 'calendar', perm: 'events.view' },
    { to: '/albums', label: 'Foto & Video Galeri', icon: 'image', perm: 'albums.view' },
    { to: '/people', label: 'Kurullar', icon: 'users', perm: 'people.view' },
  ]},
  { label: 'Görünüm', items: [
    { to: '/home-sections', label: 'Ana Sayfa Bölümleri', icon: 'home', perm: 'home_sections.view' },
    { to: '/banners', label: 'Banner Yönetimi', icon: 'image', perm: 'banners.view' },
    { to: '/popups', label: 'Popup Yönetimi', icon: 'popup', perm: 'popups.view' },
    { to: '/nav', label: 'Menü Yönetimi', icon: 'menu', perm: 'nav.view' },
    { to: '/media', label: 'Medya Kütüphanesi', icon: 'folder', perm: 'media.view' },
  ]},
  { label: 'Site Ayarları', items: [
    { to: '/settings/site', label: 'Genel Ayarlar', icon: 'gear', perm: 'settings.view' },
    { to: '/settings/seo', label: 'SEO & AI Botları', icon: 'search', perm: 'settings.view' },
    { to: '/settings/ui', label: 'Arayüz Çevirileri', icon: 'globe', perm: 'settings.edit' },
    { to: '/settings/i18n', label: 'Otomatik Çeviri', icon: 'globe', perm: 'settings.edit' },
    { to: '/settings/mail', label: 'E-posta (SMTP)', icon: 'mail', perm: 'settings.edit', adminOnly: true },
  ]},
  { label: 'Kullanıcı & Güvenlik', items: [
    { to: '/users', label: 'Kullanıcılar', icon: 'users', perm: 'users.view' },
    { to: '/roles', label: 'Roller & Yetkiler', icon: 'key', perm: 'roles.view' },
    { to: '/audit', label: 'İşlem Geçmişi', icon: 'clock', perm: 'audit.view' },
  ]},
]
const isActive = (pathname, to) => to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/')

// Menüde görünmeyen ama breadcrumb'da doğru grupta görünmesi gereken sayfalar.
const HIDDEN_NAV = { '/change-password': { group: 'Kullanıcı & Güvenlik', item: { label: 'Şifre Değiştir' } } }

function currentNav(pathname) {
  for (const g of NAV_GROUPS) for (const it of g.items) if (isActive(pathname, it.to)) return { group: g.label, item: it }
  if (HIDDEN_NAV[pathname]) return HIDDEN_NAV[pathname]
  return { group: 'Genel', item: { label: 'Kontrol Paneli' } }
}

function UserMenu({ user, initial, onLogout }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => { setOpen(false) }, [location.pathname])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'mousedown' && !e.target.closest('.user-menu'))) setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  return (
    <div className="user-menu">
      <button className="user-menu-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="top-avatar">{initial}</span>
        <span className="user-menu-meta"><b>{user?.name}</b><small>{user?.role === 'admin' ? 'Yönetici' : user?.role === 'editor' ? 'Editör' : user?.role}</small></span>
        <span className="user-menu-caret">▾</span>
      </button>
      {open && (
        <div className="user-menu-pop" role="menu">
          <div className="user-menu-head">
            <span className="top-avatar lg">{initial}</span>
            <div><b>{user?.name}</b><small>{user?.email}</small></div>
          </div>
          <Link to="/change-password" role="menuitem"><Icon name="key" /> Şifremi değiştir</Link>
          <a href="http://localhost:5173" target="_blank" rel="noreferrer" role="menuitem"><Icon name="globe" /> Siteyi görüntüle</a>
          <button onClick={onLogout} role="menuitem" className="danger"><Icon name="logout" /> Çıkış yap</button>
        </div>
      )}
    </div>
  )
}

function Layout({ children }) {
  const { user, logout } = useAuth()
  const brand = useBrand()
  const navigate = useNavigate()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)

  // Sayfa değiştiğinde mobilde açık kalan menüyü otomatik kapat.
  useEffect(() => { setNavOpen(false) }, [location.pathname])
  // Masaüstünde daraltılmış menü tercihi tarayıcıda hatırlanır.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === '1')
  function toggleCollapsed() {
    setCollapsed((c) => { localStorage.setItem('sidebarCollapsed', c ? '0' : '1'); return !c })
  }

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  // Kapatılan gruplar tarayıcıda hatırlanır, aktif sayfanın grubu her zaman açık kalır.
  const [closedGroups, setClosedGroups] = useState(() => { try { return JSON.parse(localStorage.getItem('navClosed')) || [] } catch { return [] } })
  function toggleGroup(label) {
    setClosedGroups((c) => { const n = c.includes(label) ? c.filter((x) => x !== label) : [...c, label]; localStorage.setItem('navClosed', JSON.stringify(n)); return n })
  }

  const initial = (user?.name || '?').trim().charAt(0).toUpperCase()
  const cur = currentNav(location.pathname)

  return (
    <div className="app-shell">
      <div className={`sidebar-overlay ${navOpen ? 'open' : ''}`} onClick={() => setNavOpen(false)} />
      <aside className={`sidebar ${navOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="brand">
          <img className="logo-img" src={brand.logo || '/logo.webp'} alt="" width="34" height="34" />
          <span className="brand-text">İBTAV</span>
          <button className="sidebar-collapse" onClick={toggleCollapsed} aria-label={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'} title={collapsed ? 'Genişlet' : 'Daralt'}>{collapsed ? '»' : '«'}</button>
          <button className="sidebar-close" onClick={() => setNavOpen(false)} aria-label="Menüyü kapat">×</button>
        </div>
        <nav>
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((it) => (!it.perm || hasPerm(user, it.perm)) && (!it.adminOnly || user?.role === 'admin'))
            if (visible.length === 0) return null
            const hasActive = visible.some((it) => isActive(location.pathname, it.to))
            const open = collapsed || hasActive || !closedGroups.includes(group.label)
            return (
              <div className={`nav-group ${open ? '' : 'closed'}`} key={group.label}>
                <button type="button" className="group-label" onClick={() => toggleGroup(group.label)} aria-expanded={!!open} disabled={hasActive}>
                  {group.label}<span className="group-caret">▾</span>
                </button>
                {open && visible.map((it) => (
                  <Link key={it.to} to={it.to} title={collapsed ? it.label : undefined} aria-current={isActive(location.pathname, it.to) ? 'page' : undefined}
                    className={`nav-link ${isActive(location.pathname, it.to) ? 'active' : ''}`}>
                    <span className="nav-ico"><Icon name={it.icon} /></span>
                    <span className="nav-text">{it.label}</span>
                  </Link>
                ))}
              </div>
            )
          })}
        </nav>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-toggle" onClick={() => setNavOpen(true)} aria-label="Menüyü aç">☰</button>
            <h1>İslam Bilim Tarihi Araştırma Vakfı</h1>
          </div>
          <div className="topbar-right">
            <a className="view-site-btn" href={import.meta.env.VITE_SITE_URL || (import.meta.env.DEV ? 'http://localhost:5173' : '/')} target="_blank" rel="noreferrer" title="Siteyi yeni sekmede aç"><Icon name="globe" /><span>Siteyi görüntüle</span></a>
            <Link className="ico-btn" to="/messages" title="Mesajlar"><Icon name="mail" /></Link>
            <UserMenu user={user} initial={initial} onLogout={handleLogout} />
          </div>
        </header>
        <div className="kt-toolbar">
          <h1>{cur.item.label}</h1>
          <div className="kt-breadcrumb">
            <Link to="/">Ana Sayfa</Link><span className="bullet" />
            <span>{cur.group}</span><span className="bullet" />
            <span className="current">{cur.item.label}</span>
          </div>
        </div>
        <main className="content">{children}</main>
      </div>
    </div>
  )
}

const DASH_WIDGETS = [
  { path: '/news', label: 'Haber', icon: 'news', c: 'primary', perm: 'news.view' },
  { path: '/works', label: 'Eser & Yayın', icon: 'book', c: 'success', perm: 'works.view' },
  { path: '/artifacts', label: 'Müze Eseri', icon: 'museum', c: 'info', perm: 'artifacts.view' },
  { path: '/pages', label: 'Sayfa', icon: 'page', c: 'warning', perm: 'pages.view' },
  { path: '/contact-messages', to: '/messages', label: 'Mesaj', icon: 'mail', c: 'danger', perm: 'messages.view' },
]

function Dashboard() {
  const { user } = useAuth()
  const [counts, setCounts] = useState({})
  const widgets = DASH_WIDGETS.filter((w) => hasPerm(user, w.perm))
  useEffect(() => {
    widgets.forEach((w) => api.get(w.path).then((r) => {
      const list = Array.isArray(r) ? r : (r?.items || r?.data || [])
      setCounts((c) => ({ ...c, [w.path]: list.length }))
    }).catch(() => {}))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="kt-welcome">
        <div>
          <h2>Hoş geldiniz, {user?.name}</h2>
        </div>
        {hasPerm(user, 'news.edit') && <Link to="/news" className="btn primary">+ Yeni haber</Link>}
      </div>
      <div className="kt-stats">
        {widgets.map((w) => (
          <Link key={w.path} to={w.to || w.path} className="kt-stat">
            <span className={`sym kt-c-${w.c}`}><Icon name={w.icon} /></span>
            <span className="num">{counts[w.path] ?? '–'}</span>
            <span className="lbl">{w.label}</span>
          </Link>
        ))}
      </div>
    </>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset" element={<ResetPassword />} />
      <Route path="/*" element={
        <ProtectedRoute>
          <Layout>
            <Routes>
              <Route index element={<><Dashboard /><Gate perm="stats.view" quiet><StatsPage /></Gate></>} />
              <Route path="stats" element={<Gate perm="stats.view"><StatsPage /></Gate>} />
              <Route path="news" element={<Gate perm="news.view"><CrudPage config={newsConfig} /></Gate>} />
              <Route path="news-categories" element={<Gate perm="news.view"><CrudPage config={newsCategoriesConfig} /></Gate>} />
              <Route path="pages" element={<Gate perm="pages.view"><PagesRoute /></Gate>} />
              <Route path="works" element={<Gate perm="works.view"><CrudPage config={worksConfig} /></Gate>} />
              <Route path="events" element={<Gate perm="events.view"><CrudPage config={eventsConfig} /></Gate>} />
              <Route path="albums" element={<Gate perm="albums.view"><CrudPage config={albumsConfig} /></Gate>} />
              <Route path="documents" element={<Gate perm="documents.view"><CrudPage config={documentsConfig} /></Gate>} />
              <Route path="people" element={<Gate perm="people.view"><CrudPage config={peopleConfig} /></Gate>} />
              <Route path="artifacts" element={<Gate perm="artifacts.view"><CrudPage config={artifactsConfig} /></Gate>} />
              <Route path="categories" element={<Gate perm="categories.view"><CrudPage config={categoriesConfig} /></Gate>} />
              <Route path="page-types" element={<Gate perm="page_types.view"><CrudPage config={pageTypesConfig} /></Gate>} />
              <Route path="banners" element={<Gate perm="banners.view"><CrudPage config={bannersConfig} /></Gate>} />
              <Route path="popups" element={<Gate perm="popups.view"><CrudPage config={popupsConfig} /></Gate>} />
              <Route path="home-sections" element={<Gate perm="home_sections.view"><CrudPage config={homeSectionsConfig} /></Gate>} />
              <Route path="nav" element={<Gate perm="nav.view"><NavPage /></Gate>} />
              <Route path="media" element={<Gate perm="media.view"><MediaPage /></Gate>} />
              <Route path="settings/site" element={<Gate perm="settings.view"><SiteSettingsPage /></Gate>} />
              <Route path="settings/seo" element={<Gate perm="settings.view"><SeoSettingsPage /></Gate>} />
              <Route path="settings/ui" element={<Gate perm="settings.edit"><UiStringsPage /></Gate>} />
              <Route path="settings/i18n" element={<Gate perm="settings.edit"><I18nSettingsPage /></Gate>} />
              <Route path="settings/mail" element={<Gate perm="settings.edit"><MailSettingsPage /></Gate>} />
              <Route path="messages" element={<Gate perm="messages.view"><ContactMessagesPage /></Gate>} />
              <Route path="users" element={<Gate perm="users.view">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                  <Link to="/change-password" className="btn"><Icon name="key" /> Şifremi değiştir</Link>
                </div>
                <CrudPage config={usersConfig} />
              </Gate>} />
              <Route path="roles" element={<Gate perm="roles.view"><RolesPage /></Gate>} />
              <Route path="audit" element={<Gate perm="audit.view"><AuditLogPage /></Gate>} />
              <Route path="change-password" element={<ChangePasswordPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </ProtectedRoute>
      } />
    </Routes>
  )
}
