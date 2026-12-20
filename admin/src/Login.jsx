// Giriş ekranı: solda tam yükseklik görsel/marka alanı, sağda form.
// Modlar: giriş, şifremi unuttum (e-postaya link), /reset?token=… ile yeni şifre belirleme.
// Görsel/logo/ad DB'den gelir (site_settings.site: adminLoginImage, logo, name).
import { useEffect, useState } from 'react'
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { api } from './api.js'
import { ErrorBox, SuccessBox } from './components.jsx'

// Logo/favicon DB'den (Site Ayarları > Marka). Kayıttan sonra 'brand-changed' olayıyla yenilenir.
export function useBrand() {
  const [site, setSite] = useState({})
  useEffect(() => {
    const load = () => fetch('/api/public/settings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((d) => {
      const s = d.site || {}
      setSite(s)
      const l = document.querySelector('link[rel="icon"]')
      if (l) l.href = s.favicon || s.logo || '/favicon.png'
    }).catch(() => {})
    load()
    window.addEventListener('brand-changed', load)
    return () => window.removeEventListener('brand-changed', load)
  }, [])
  return site
}

function AuthShell({ title, sub, children }) {
  const site = useBrand()
  // DB'de görsel/logo yoksa ana sayfadaki hero görseli ve logo (admin/public kopyaları) kullanılır.
  const base = import.meta.env.BASE_URL
  const img = site.adminLoginImage || `${base}login-bg.jpg`
  return (
    <div className="auth-split">
      <aside className="auth-visual">
        <div className="auth-visual-img" style={{ backgroundImage: `url("${img}")` }} />
        <div className="auth-visual-top">
          <img src={site.logo || `${base}logo.webp`} alt="" className="auth-logo" />
          <span className="auth-badge">Yönetim Paneli</span>
        </div>
        <div className="auth-visual-inner">
          <span className="auth-rule" />
          <h2>{site.name || 'İBTAV'}</h2>
          {site.tagline && <p>{site.tagline}</p>}
          <ul className="auth-points">
            <li>Haber, sayfa ve medya yönetimi</li>
            <li>Türkçe, İngilizce, Almanca ve Arapça içerik</li>
            <li>Rol bazlı yetki ve işlem kayıtları</li>
          </ul>
        </div>
        <div className="auth-visual-foot">© {new Date().getFullYear()} {site.name || 'İBTAV'} · Yetkisiz erişim kayıt altına alınır.</div>
      </aside>
      <main className="auth-panel">
        <div className="auth-form">
          <h1>{title}</h1>
          {sub && <p className="sub">{sub}</p>}
          {children}
        </div>
      </main>
    </div>
  )
}

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [hp, setHp] = useState('') // honeypot: insanlar görmez, botlar doldurur
  const [t0] = useState(() => Date.now())
  const guard = () => ({ website: hp, t: Date.now() - t0 })

  async function handleLogin(e) {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    try {
      await login(email, password, guard())
      navigate(location.state?.from || '/', { replace: true })
    } catch (e2) { setError(e2.message) } finally { setBusy(false) }
  }

  // Sadece geliştirme ortamında: bilgiler admin/.env.development.local'dan gelir, prod build'e girmez.
  const devCreds = import.meta.env.DEV && import.meta.env.VITE_DEV_EMAIL && import.meta.env.VITE_DEV_PASSWORD
  async function handleDevLogin() {
    setBusy(true); setError(null)
    try {
      await login(import.meta.env.VITE_DEV_EMAIL, import.meta.env.VITE_DEV_PASSWORD)
      navigate(location.state?.from || '/', { replace: true })
    } catch (e2) { setError(e2.message) } finally { setBusy(false) }
  }

  async function handleForgot(e) {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    try {
      const r = await api.post('/auth/forgot', { email, ...guard() })
      setInfo(r.message)
    } catch (e2) { setError(e2.message) } finally { setBusy(false) }
  }

  const switchTo = (m) => { setMode(m); setError(null); setInfo(null) }

  return mode === 'login' ? (
    <AuthShell title="Yönetim Paneli" sub="Devam etmek için giriş yapın.">
      <ErrorBox message={error} />
      <form onSubmit={handleLogin}>
        <input className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={hp} onChange={(e) => setHp(e.target.value)} />
        <div className="field">
          <label htmlFor="email">E-posta</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <div className="field">
          <div className="auth-label-row">
            <label htmlFor="password">Şifre</label>
            <button type="button" className="link-btn" onClick={() => switchTo('forgot')}>Şifremi unuttum</button>
          </div>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
      </form>
      {devCreds && <button type="button" className="btn auth-block auth-dev" disabled={busy} onClick={handleDevLogin}>⚡ Otomatik giriş (geliştirme)</button>}
    </AuthShell>
  ) : (
    <AuthShell title="Şifremi unuttum" sub="Hesabınıza tanımlı e-posta adresini girin, size şifre sıfırlama bağlantısı gönderelim.">
      <ErrorBox message={error} />
      {info && <SuccessBox message={info} />}
      <form onSubmit={handleForgot}>
        <input className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={hp} onChange={(e) => setHp(e.target.value)} />
        <div className="field">
          <label htmlFor="femail">E-posta</label>
          <input id="femail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Sıfırlama bağlantısı gönder'}</button>
      </form>
      <p className="auth-foot"><button type="button" className="link-btn" onClick={() => switchTo('login')}>← Girişe dön</button></p>
    </AuthShell>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (p1 !== p2) { setError('Şifreler eşleşmiyor'); return }
    setBusy(true); setError(null)
    try { await api.post('/auth/reset', { token, password: p1 }); setDone(true) } catch (e2) { setError(e2.message) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Yeni şifre belirle" sub={done ? null : 'En az 8 karakterli yeni şifrenizi girin.'}>
      <ErrorBox message={error} />
      {done ? (
        <>
          <SuccessBox message="Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz." />
          <Link className="btn primary auth-block" to="/login">Giriş yap</Link>
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="p1">Yeni şifre</label>
            <input id="p1" type="password" autoComplete="new-password" minLength={8} required value={p1} onChange={(e) => setP1(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label htmlFor="p2">Yeni şifre (tekrar)</label>
            <input id="p2" type="password" autoComplete="new-password" minLength={8} required value={p2} onChange={(e) => setP2(e.target.value)} />
          </div>
          <button className="btn primary" type="submit" disabled={busy || !token}>{busy ? 'Kaydediliyor…' : 'Şifreyi kaydet'}</button>
          {!token && <p className="small-muted">Bağlantı eksik. E-postadaki bağlantıyı tekrar açın.</p>}
        </form>
      )}
      <p className="auth-foot"><Link to="/login">← Girişe dön</Link></p>
    </AuthShell>
  )
}
