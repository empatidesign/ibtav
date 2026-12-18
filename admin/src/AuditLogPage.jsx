// Audit log (işlem geçmişi): filtre, gruplama (gün / kullanıcı / modül), sayfalama ve açılır detay.
import { Fragment, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'
import { ErrorBox, Spinner } from './components.jsx'

const ACTIONS = {
  create: ['Oluşturdu', 'success'], update: ['Güncelledi', 'info'], delete: ['Sildi', 'danger'],
  bulk_delete: ['Toplu sildi', 'danger'], bulk_update: ['Toplu güncelledi', 'info'], reorder: ['Sıraladı', 'muted'],
  upload: ['Yükledi', 'success'], login: ['Giriş yaptı', 'muted'], 'login-failed': ['Başarısız giriş', 'danger'],
  'password-reset-request': ['Şifre sıfırlama istedi', 'warning'], 'password-reset': ['Şifre sıfırladı', 'warning'],
  'change-password': ['Şifre değiştirdi', 'warning'], sync: ['Senkronize etti', 'muted'], seed: ['Başlangıç verisi', 'muted'],
}
const ENTITIES = {
  news: 'Haberler', pages: 'Sayfalar', page_types: 'Sayfa Türleri', categories: 'Müze Kategorileri', artifacts: 'Müze Eserleri',
  works: 'Eserler & Yayınlar', media: 'Medya', nav_items: 'Menü', home_sections: 'Ana Sayfa Bölümleri', banners: 'Banner',
  popups: 'Popup', contact_messages: 'Mesajlar', users: 'Kullanıcılar', roles: 'Roller', site_settings: 'Ayarlar',
  auth: 'Oturum', content: 'İçerik', database: 'Veritabanı',
}
const actionLabel = (a) => ACTIONS[a]?.[0] || a
const entityLabel = (e) => ENTITIES[e] || e
const parseDetails = (d) => { try { return d ? JSON.parse(d) : null } catch { return null } }
// SQLite datetime('now') UTC döner, yerel saate çevir.
const toDate = (s) => new Date(String(s).replace(' ', 'T') + 'Z')
const fmtDay = (d) => d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtTime = (d) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
function browserOf(ua) {
  if (!ua) return ''
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /curl/i.test(ua) ? 'curl' : 'Diğer'
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${b} / ${os}` : b
}

const EMPTY = { user: '', action: '', entity: '', from: '', to: '', q: '' }

export function AuditLogPage() {
  const [filters, setFilters] = useState(EMPTY)
  const [groupBy, setGroupBy] = useState('day')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ rows: [], total: 0, limit: 100, facets: { users: [], actions: [], entities: [] } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(() => new Set())

  useEffect(() => {
    setLoading(true)
    const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), page, limit: 100 })
    const t = setTimeout(() => {
      api.get(`/audit?${qs}`).then((d) => { setData(d); setError(null) }).catch((e) => setError(e.message)).finally(() => setLoading(false))
    }, filters.q ? 300 : 0)
    return () => clearTimeout(t)
  }, [filters, page])

  const set = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })) }
  const toggle = (id) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const groups = useMemo(() => {
    const m = new Map()
    for (const r of data.rows) {
      const d = toDate(r.created_at)
      const key = groupBy === 'day' ? fmtDay(d) : groupBy === 'user' ? (r.user_name ? `${r.user_name} (${r.user_email})` : r.user_email) : entityLabel(r.entity)
      if (!m.has(key)) m.set(key, [])
      m.get(key).push(r)
    }
    return [...m]
  }, [data.rows, groupBy])

  const pages = Math.max(1, Math.ceil(data.total / data.limit))
  const hasFilter = Object.values(filters).some(Boolean)

  return (
    <div>
      <div className="toolbar"><h2>İşlem Geçmişi</h2><span className="muted">{data.total} kayıt</span></div>
      <div className="card audit-filters">
        <select value={filters.user} onChange={set('user')} aria-label="Kullanıcı">
          <option value="">Tüm kullanıcılar</option>
          {data.facets.users.map((f) => <option key={f.v} value={f.v}>{f.v} ({f.n})</option>)}
        </select>
        <select value={filters.action} onChange={set('action')} aria-label="İşlem">
          <option value="">Tüm işlemler</option>
          {data.facets.actions.map((f) => <option key={f.v} value={f.v}>{actionLabel(f.v)} ({f.n})</option>)}
        </select>
        <select value={filters.entity} onChange={set('entity')} aria-label="Modül">
          <option value="">Tüm modüller</option>
          {data.facets.entities.map((f) => <option key={f.v} value={f.v}>{entityLabel(f.v)} ({f.n})</option>)}
        </select>
        <input type="date" value={filters.from} onChange={set('from')} aria-label="Başlangıç tarihi" />
        <input type="date" value={filters.to} onChange={set('to')} aria-label="Bitiş tarihi" />
        <input type="search" placeholder="Ara (kayıt adı, ID, IP)" value={filters.q} onChange={set('q')} />
        <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} aria-label="Gruplama">
          <option value="day">Güne göre grupla</option>
          <option value="user">Kullanıcıya göre grupla</option>
          <option value="entity">Modüle göre grupla</option>
        </select>
        {hasFilter && <button className="btn" onClick={() => { setPage(1); setFilters(EMPTY) }}>Temizle</button>}
      </div>
      <ErrorBox message={error} />
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        {loading && !data.rows.length ? <Spinner /> : data.rows.length === 0 ? (
          <div className="empty-state">Kayıt yok.</div>
        ) : (
          <table className="data-table audit-table">
            <thead><tr><th>Saat</th><th>Kullanıcı</th><th>İşlem</th><th>Modül</th><th>Kayıt</th><th>IP</th><th /></tr></thead>
            <tbody>
              {groups.map(([key, rows]) => (
                <Fragment key={key}>
                  <tr className="audit-group"><td colSpan={7}>{key} <span className="muted">· {rows.length} işlem</span></td></tr>
                  {rows.map((r) => {
                    const d = toDate(r.created_at)
                    const det = parseDetails(r.details)
                    const isOpen = open.has(r.id)
                    const [label, tone] = ACTIONS[r.action] || [r.action, 'muted']
                    return (
                      <Fragment key={r.id}>
                        <tr className="audit-row" onClick={() => toggle(r.id)}>
                          <td title={d.toLocaleString('tr-TR')}>{groupBy === 'day' ? fmtTime(d) : d.toLocaleString('tr-TR')}</td>
                          <td><strong>{r.user_name || r.user_email}</strong>{r.user_name && <div className="muted small">{r.user_email}</div>}</td>
                          <td><span className={`badge badge-${tone}`}>{label}</span></td>
                          <td>{entityLabel(r.entity)}</td>
                          <td>{det?.title ? <>{det.title} <span className="muted small">#{r.entity_id}</span></> : r.entity_id && `#${r.entity_id}`}
                            {det?.count != null && <span className="muted small"> ({det.count} kayıt)</span>}</td>
                          <td className="muted small">{r.ip}</td>
                          <td className="muted">{isOpen ? '▾' : '▸'}</td>
                        </tr>
                        {isOpen && (
                          <tr className="audit-detail"><td colSpan={7}>
                            <dl>
                              <dt>Tarih</dt><dd>{d.toLocaleString('tr-TR')}</dd>
                              <dt>Kullanıcı</dt><dd>{r.user_name ? `${r.user_name} · ` : ''}{r.user_email}{r.user_role ? ` · rol: ${r.user_role}` : ''}</dd>
                              <dt>İşlem</dt><dd>{label} → {entityLabel(r.entity)} {r.entity_id && `#${r.entity_id}`}</dd>
                              <dt>IP</dt><dd>{r.ip || '—'}</dd>
                              <dt>Tarayıcı</dt><dd title={r.user_agent}>{browserOf(r.user_agent) || '—'}</dd>
                            </dl>
                            {det?.changes?.length > 0 ? (
                              <table className="audit-diff">
                                <thead><tr><th>Alan</th><th>Önceki</th><th>Yeni</th></tr></thead>
                                <tbody>{det.changes.map((c) => (
                                  <tr key={c.field}><td>{c.field}</td><td className="del">{c.from ?? ''}</td><td className="add">{c.to}</td></tr>
                                ))}</tbody>
                              </table>
                            ) : r.action === 'update' && <p className="muted small">{det ? 'Değişen alan yok.' : 'Bu kayıt detay loglaması eklenmeden önce oluşturulmuş.'}</p>}
                          </td></tr>
                        )}
                      </Fragment>
                    )
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="pager">
          <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Önceki</button>
          <span>{page} / {pages}</span>
          <button className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sonraki ›</button>
        </div>
      )}
    </div>
  )
}
