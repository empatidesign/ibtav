// Ziyaretçi raporu: tarih aralığı (hazır kısayollar + özel), saat/gün/ay/yıl gruplama, sayfa filtresi,
// IP bazlı tekil sayım, önceki döneme göre değişim, cihaz/tarayıcı/işletim sistemi, saat ve gün dağılımı, CSV dışa aktarma.
import { useEffect, useState } from 'react'
import { api } from './api.js'

const pad = (n) => String(n).padStart(2, '0')
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d }
const PRESETS = [
  ['Bugün', () => [fmt(new Date()), fmt(new Date())]],
  ['Dün', () => [fmt(ago(1)), fmt(ago(1))]],
  ['Son 7 gün', () => [fmt(ago(6)), fmt(new Date())]],
  ['Son 30 gün', () => [fmt(ago(29)), fmt(new Date())]],
  ['Bu ay', () => { const d = new Date(); return [fmt(new Date(d.getFullYear(), d.getMonth(), 1)), fmt(d)] }],
  ['Geçen ay', () => { const d = new Date(); return [fmt(new Date(d.getFullYear(), d.getMonth() - 1, 1)), fmt(new Date(d.getFullYear(), d.getMonth(), 0))] }],
  ['Bu yıl', () => [`${new Date().getFullYear()}-01-01`, fmt(new Date())]],
  ['Geçen yıl', () => { const y = new Date().getFullYear() - 1; return [`${y}-01-01`, `${y}-12-31`] }],
  ['Son 3 yıl', () => [fmt(ago(1095)), fmt(new Date())]],
]
const GROUPS = [['', 'Otomatik'], ['hour', 'Saatlik'], ['day', 'Günlük'], ['month', 'Aylık'], ['year', 'Yıllık']]
const WD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const n = (v) => Number(v || 0).toLocaleString('tr-TR')

function label(group, l) {
  if (group === 'month') { const [y, m] = l.split('-'); return `${MONTHS[+m - 1]} ${y}` }
  if (group === 'day') { const [y, m, d] = l.split('-'); return `${d}.${m}.${y}` }
  if (group === 'hour') { const [dt, h] = l.split(' '); const [, m, d] = dt.split('-'); return `${d}.${m} ${h}` }
  return l
}
const localTime = (s) => s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString('tr-TR') : ''

function Change({ cur, prev }) {
  if (!prev) return null
  const p = Math.round(((cur - prev) / prev) * 100)
  return <small className={p >= 0 ? 'stats-up' : 'stats-down'}>{p >= 0 ? '▲' : '▼'} %{Math.abs(p)}</small>
}

function Bars({ rows, labelKey, fmtLabel = (x) => x, onPick }) {
  const max = Math.max(1, ...rows.map((r) => r.views))
  if (!rows.length) return <div className="empty-state">Bu aralıkta veri yok.</div>
  return (
    <table className="stats-table">
      <tbody>
        {rows.map((r) => (
          <tr key={r[labelKey]} className={onPick ? 'clickable' : ''} onClick={onPick ? () => onPick(r[labelKey]) : undefined}
            title={onPick ? 'Bu sayfaya göre filtrele' : undefined}>
            <td className="stats-label">{fmtLabel(r[labelKey])}</td>
            <td className="stats-bar-cell"><div className="stats-bar" style={{ width: `${(r.views / max) * 100}%` }} /></td>
            <td className="stats-num">{n(r.views)}{r.ips != null && <small> / {n(r.ips)} IP</small>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function toCsv(d) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const block = (title, head, rows) => [title, head.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';')), '']
  const lines = [
    `İBTAV ziyaretçi raporu;${d.from} - ${d.to}${d.path ? `;${d.path}` : ''}`, '',
    ...block('Özet', ['Görüntüleme', 'Tekil IP', 'Oturum', 'Yeni IP'], [[d.totals.views, d.totals.ips, d.totals.sessions, d.newIps]]),
    ...block('Zaman serisi', ['Dönem', 'Görüntüleme', 'Tekil IP'], d.series.map((r) => [r.label, r.views, r.ips])),
    ...block('Sayfalar', ['Sayfa', 'Görüntüleme', 'Tekil IP'], d.pages.map((r) => [r.path, r.views, r.ips])),
    ...block('Kaynaklar', ['Kaynak', 'Görüntüleme', 'Tekil IP'], d.referrers.map((r) => [r.source, r.views, r.ips])),
    ...block('Cihaz', ['Cihaz', 'Görüntüleme', 'Tekil IP'], d.devices.map((r) => [r.device, r.views, r.ips])),
    ...block('Tarayıcı', ['Tarayıcı', 'Görüntüleme', 'Tekil IP'], d.browsers.map((r) => [r.browser, r.views, r.ips])),
    ...block('İşletim sistemi', ['OS', 'Görüntüleme', 'Tekil IP'], d.os.map((r) => [r.os, r.views, r.ips])),
    ...block('En aktif IP kimlikleri', ['IP kodu', 'Görüntüleme', 'Farklı sayfa', 'İlk', 'Son'], d.topIps.map((r) => [r.ip, r.views, r.pages, localTime(r.first), localTime(r.last)])),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = `ziyaret-raporu-${d.from}_${d.to}.csv`; a.click()
  URL.revokeObjectURL(url)
}

export function StatsPage() {
  const [range, setRange] = useState(PRESETS[3][1]())
  const [group, setGroup] = useState('')
  const [path, setPath] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [from, to] = range

  useEffect(() => {
    let alive = true
    setError('')
    const q = new URLSearchParams({ from, to, ...(group && { group }), ...(path && { path }) })
    api.get(`/stats?${q}`).then((d) => alive && setData(d)).catch((e) => alive && setError(e.message))
    return () => { alive = false }
  }, [from, to, group, path])

  const t = data?.totals, p = data?.previous
  const hours = data ? Array.from({ length: 24 }, (_, h) => ({ hour: `${pad(h)}:00`, views: data.hours.find((x) => x.hour === h)?.views || 0 })) : []
  const weekdays = data ? [1, 2, 3, 4, 5, 6, 0].map((w) => ({ wd: WD[w], views: data.weekdays.find((x) => x.wd === w)?.views || 0 })) : []

  return (
    <div className="card">
      <div className="toolbar" style={{ padding: 0 }}>
        <h2>Ziyaretçi Raporu</h2>
        <div className="actions">{data && <button className="btn" onClick={() => toCsv(data)}>CSV indir</button>}</div>
      </div>
      <div className="stats-tabs">
        {PRESETS.map(([l, fn]) => {
          const r = fn()
          return <button key={l} className={`btn compact ${r[0] === from && r[1] === to ? 'primary' : ''}`} onClick={() => setRange(r)}>{l}</button>
        })}
      </div>
      <div className="stats-filters">
        <label>Başlangıç <input type="date" value={from} max={to} onChange={(e) => e.target.value && setRange([e.target.value, to])} /></label>
        <label>Bitiş <input type="date" value={to} min={from} max={fmt(new Date())} onChange={(e) => e.target.value && setRange([from, e.target.value])} /></label>
        <label>Gruplama <select value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {path && <span className="stats-chip">Sayfa: {path} <button className="btn compact" onClick={() => setPath('')} aria-label="Sayfa filtresini kaldır">✕</button></span>}
      </div>
      {error && <div className="empty-state">{error}</div>}
      {!data && !error && <div className="loading-box">Yükleniyor…</div>}
      {data && (
        <>
          <div className="stats-kpis">
            <div className="stats-kpi"><span>{n(t.views)}</span>Sayfa görüntüleme <Change cur={t.views} prev={p.views} /></div>
            <div className="stats-kpi"><span>{n(t.ips)}</span>Tekil IP (ziyaretçi) <Change cur={t.ips} prev={p.ips} /></div>
            <div className="stats-kpi"><span>{n(data.newIps)}</span>Yeni IP (ilk kez gelen)</div>
            <div className="stats-kpi"><span>{n(t.ips - data.newIps)}</span>Geri dönen IP</div>
            <div className="stats-kpi"><span>{n(t.sessions)}</span>Günlük oturum <Change cur={t.sessions} prev={p.sessions} /></div>
            <div className="stats-kpi"><span>{t.ips ? (t.views / t.ips).toFixed(1) : 0}</span>IP başı sayfa</div>
          </div>
          <p className="small-muted">Karşılaştırma: önceki eşit uzunluktaki dönem ({n(p.views)} görüntüleme, {n(p.ips)} IP). Saatler Türkiye saatine göredir.</p>

          <h3>Zaman içinde ({GROUPS.find((g) => g[0] === data.group)?.[1]})</h3>
          <Bars rows={data.series} labelKey="label" fmtLabel={(l) => label(data.group, l)} />

          <div className="stats-grid">
            <div><h3>Sayfalar {!path && <small className="small-muted">(tıklayarak filtrele)</small>}</h3>
              <Bars rows={data.pages} labelKey="path" onPick={path ? undefined : setPath} /></div>
            <div>
              <h3>Trafik kaynakları</h3><Bars rows={data.referrers} labelKey="source" />
              <h3>Cihaz</h3><Bars rows={data.devices} labelKey="device" />
              <h3>Tarayıcı</h3><Bars rows={data.browsers} labelKey="browser" />
              <h3>İşletim sistemi</h3><Bars rows={data.os} labelKey="os" />
            </div>
          </div>
          <div className="stats-grid">
            <div><h3>Günün saatlerine göre</h3><Bars rows={hours} labelKey="hour" /></div>
            <div><h3>Haftanın günlerine göre</h3><Bars rows={weekdays} labelKey="wd" /></div>
          </div>

          <h3>En aktif IP'ler</h3>
          <p className="small-muted">Gizlilik (KVKK) için gerçek IP saklanmaz, her IP'ye sabit anonim bir kod verilir. Aynı kod = aynı IP.</p>
          {data.topIps.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>IP kodu</th><th>Görüntüleme</th><th>Farklı sayfa</th><th>İlk ziyaret</th><th>Son ziyaret</th></tr></thead>
              <tbody>{data.topIps.map((r) => (
                <tr key={r.ip}><td className="mono">{r.ip}</td><td>{n(r.views)}</td><td>{n(r.pages)}</td><td>{localTime(r.first)}</td><td>{localTime(r.last)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <div className="empty-state">Bu aralıkta veri yok.</div>}
        </>
      )}
    </div>
  )
}
