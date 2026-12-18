// Şema tabanlı genel CRUD sayfası: liste tablosu + ekle/düzenle modalı + sil.
// Her modül (haberler, bannerlar, sayfalar...) sadece bir "config" nesnesi verir.
// Liste özellikleri: arama, sütun sıralama, sürükle-bırak sıralama (sort_order),
// çoklu seçim + toplu işlem (sil / yayınla / taslak), tek tıkla aktif/pasif, zamanlı yayın rozeti.
import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { api } from './api.js'
import { Modal, FormGrid, Icon, Badge, Spinner, ErrorBox, SuccessBox, useFlash } from './components.jsx'
import { useAuth, hasPerm } from './auth.jsx'

/**
 * config (öncekilere ek):
 *  toggle: { field:'status', on:'published', off:'draft' } veya { field:'active', on:true, off:false }
 *  reorderable: true  -> sort_order ile sürükle-bırak
 *  searchKeys: ['title', ...]
 *  scheduleField: 'publish_at'
 */
function isLive(row, cfg) {
  const t = cfg.toggle
  if (!t) return null
  const on = row[t.field] === t.on || (t.on === true && row[t.field] === 1)
  return on
}
function isScheduled(row, cfg) {
  const f = cfg.scheduleField
  return f && row[f] && new Date(row[f]) > new Date()
}
function fmtDate(v) {
  if (!v) return ''
  const d = new Date(v)
  return isNaN(d) ? v : d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
}

export function CrudPage({ config }) {
  const { user } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [flash, setFlash] = useFlash()
  const [dynamicOptions, setDynamicOptions] = useState({})
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState(null) // {key, dir}
  const [sel, setSel] = useState([])
  const dragId = useRef(null)
  const [dragOver, setDragOver] = useState(null)

  const idKey = config.idKey || 'id'
  const mod = config.perm || config.basePath.slice(1).replace(/-/g, '_')
  const canWrite = hasPerm(user, `${mod}.edit`)
  const canDelete = hasPerm(user, `${mod}.delete`)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.get(config.basePath)
      setRows(config.afterList ? config.afterList(data) : data)
      setSel([])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [config])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!config.loadOptions) return
    config.loadOptions().then(setDynamicOptions).catch(() => {})
  }, [config])

  const searchKeys = config.searchKeys || config.columns.map((c) => c.key)
  const view = useMemo(() => {
    let list = rows
    if (q.trim()) {
      const s = q.trim().toLocaleLowerCase('tr')
      list = list.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLocaleLowerCase('tr').includes(s)))
    }
    if (config.toggle && filter !== 'all') {
      list = list.filter((r) => {
        if (filter === 'scheduled') return isScheduled(r, config)
        return filter === 'on' ? isLive(r, config) : !isLive(r, config)
      })
    }
    if (sort) {
      const { key, dir } = sort
      list = [...list].sort((a, b) => {
        const x = a[key] ?? '', y = b[key] ?? ''
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'tr', { numeric: true })
        return dir === 'asc' ? r : -r
      })
    }
    return list
  }, [rows, q, filter, sort, config]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sürükle-bırak yalnızca filtre/arama/sıralama yokken anlamlı
  const canDrag = canWrite && config.reorderable && !q && filter === 'all' && !sort

  function openCreate() { setEditing({ ...(config.emptyValues || {}) }) }
  function openEdit(row) { setEditing(config.prepareForEdit ? config.prepareForEdit(row) : { ...row }) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      let body = { ...editing }
      for (const key of config.jsonTextFields || []) {
        if (typeof body[key] === 'string') {
          try { body[key] = body[key].trim() ? JSON.parse(body[key]) : (config.jsonArrayFields?.includes(key) ? [] : {}) }
          catch { throw new Error(`"${key}" alanı geçerli JSON değil`) }
        }
      }
      // Çeviri sekmelerindeki JSON alanları da doğrula/parse et (boşsa TR kullanılır)
      if (body.translations_json && typeof body.translations_json === 'object') {
        const tj = {}
        for (const [lng, t] of Object.entries(body.translations_json)) {
          tj[lng] = { ...t }
          for (const key of config.jsonTextFields || []) {
            if (typeof tj[lng][key] !== 'string') continue
            if (!tj[lng][key].trim()) { delete tj[lng][key]; continue }
            try { tj[lng][key] = JSON.parse(tj[lng][key]) } catch { throw new Error(`${lng.toUpperCase()} sekmesindeki "${key}" geçerli JSON değil`) }
          }
        }
        body.translations_json = tj
      }
      for (const f of config.fields || []) {
        if (f.required && f.type !== 'section' && (body[f.key] === undefined || body[f.key] === null || String(body[f.key]).trim() === '')) {
          throw new Error(`"${f.label}" alanı zorunlu`)
        }
      }
      if (config.beforeSubmit) body = config.beforeSubmit(body)
      const id = editing[idKey]
      if (id) await api.put(`${config.basePath}/${id}`, body)
      else await api.post(config.basePath, body)
      setEditing(null)
      setFlash({ type: 'success', text: 'Kaydedildi.' })
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(config.deleteConfirm ? config.deleteConfirm(row) : 'Bu kaydı silmek istediğinize emin misiniz?')) return
    try {
      await api.del(`${config.basePath}/${row[idKey]}`)
      setFlash({ type: 'success', text: 'Silindi.' })
      await load()
    } catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  async function bulk(action, value) {
    if (!sel.length) return
    if (action === 'delete' && !window.confirm(`${sel.length} kayıt silinecek. Emin misiniz?`)) return
    try {
      const body = action === 'delete' ? { ids: sel, action } : { ids: sel, action: 'set', field: config.toggle.field, value }
      const r = await api.post(`${config.basePath}/bulk`, body)
      setFlash({ type: 'success', text: `${r.changed} kayıt güncellendi.` })
      await load()
    } catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  async function toggleRow(row) {
    const t = config.toggle
    const next = isLive(row, config) ? t.off : t.on
    setRows((rs) => rs.map((r) => r[idKey] === row[idKey] ? { ...r, [t.field]: next } : r))
    try { await api.post(`${config.basePath}/bulk`, { ids: [row[idKey]], action: 'set', field: t.field, value: next }) }
    catch (e) { setFlash({ type: 'error', text: e.message }); load() }
  }

  async function dropOn(target) {
    const from = dragId.current
    dragId.current = null
    setDragOver(null)
    if (from == null || from === target[idKey]) return
    const ids = rows.map((r) => r[idKey])
    const a = ids.indexOf(from), b = ids.indexOf(target[idKey])
    ids.splice(b, 0, ids.splice(a, 1)[0])
    const byId = Object.fromEntries(rows.map((r) => [r[idKey], r]))
    setRows(ids.map((id, i) => ({ ...byId[id], sort_order: i })))
    try {
      await api.post(`${config.basePath}/reorder`, { ids })
      setFlash({ type: 'success', text: 'Sıralama kaydedildi.' })
    } catch (e) { setFlash({ type: 'error', text: e.message }); load() }
  }

  function clickSort(key) {
    setSort((s) => !s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null)
  }

  const allSel = view.length > 0 && view.every((r) => sel.includes(r[idKey]))
  const showCheck = !config.noBulk && (canWrite || canDelete)
  const t = config.toggle

  if (editing && config.fields && config.fullPage) {
    const isNew = !editing[idKey]
    const main = config.fields.filter((f) => !f.side)
    const side = config.fields.filter((f) => f.side)
    const groups = []
    for (const f of side) {
      if (f.type === 'section' || !groups.length) groups.push({ head: f.type === 'section' ? f : null, fields: [] })
      if (f.type !== 'section') groups[groups.length - 1].fields.push(f)
    }
    return (
      <form className="editor-page" onSubmit={handleSave}>
        <div className="editor-head">
          <button type="button" className="btn ghost" onClick={() => setEditing(null)}>← {config.title}</button>
          <h2>{isNew ? 'Yeni kayıt' : (editing.title || 'Düzenle')}</h2>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setEditing(null)}>Vazgeç</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
          </div>
        </div>
        <ErrorBox message={error} />
        <div className="editor-layout">
          <div className="editor-main card">
            <FormGrid fields={main} values={editing} setValues={setEditing} dynamicOptions={dynamicOptions} />
          </div>
          <aside className="editor-side">
            {groups.map((g, i) => (
              <div className="card editor-box" key={i}>
                {g.head && <h4>{g.head.label}</h4>}
                {g.head?.hint && <div className="hint">{g.head.hint}</div>}
                <FormGrid fields={g.fields} values={editing} setValues={setEditing} dynamicOptions={dynamicOptions} />
              </div>
            ))}
          </aside>
        </div>
      </form>
    )
  }

  return (
    <div>
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      <ErrorBox message={loading ? null : error} />
      <div className="card card-flush" style={{ padding: 0 }}>
        <div className="toolbar">
          <h2>{config.title} <span className="count-pill">{rows.length}</span></h2>
          <div className="actions">
            <input className="search-input" type="search" placeholder="Ara…" value={q} onChange={(e) => setQ(e.target.value)} />
            {t && (
              <select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">Tümü</option>
                <option value="on">{t.onLabel || 'Aktif'}</option>
                <option value="off">{t.offLabel || 'Pasif'}</option>
                {config.scheduleField && <option value="scheduled">Zamanlanmış</option>}
              </select>
            )}
            {config.extraActions?.(load)}
            {canWrite && config.fields && config.allowCreate !== false && <button className="btn primary" onClick={openCreate}><Icon name="plus" /> Yeni ekle</button>}
          </div>
        </div>
        {sel.length > 0 && (
          <div className="bulk-bar">
            <strong>{sel.length} seçili</strong>
            {canWrite && t && <button className="btn compact" onClick={() => bulk('set', t.on)}>{t.onAction || 'Aktif yap'}</button>}
            {canWrite && t && <button className="btn compact" onClick={() => bulk('set', t.off)}>{t.offAction || 'Pasif yap'}</button>}
            {canDelete && config.allowDelete !== false && <button className="btn compact danger" onClick={() => bulk('delete')}>Seçilenleri sil</button>}
            <button className="btn compact ghost" onClick={() => setSel([])}>Seçimi temizle</button>
          </div>
        )}
        {config.reorderable && canWrite && !canDrag && rows.length > 1 && (
          <div className="hint" style={{ padding: '0 24px 8px' }}>Sürükle-bırak sıralama için arama, filtre ve sütun sıralamasını kaldırın.</div>
        )}
        <div style={{ overflowX: 'auto' }}>
          {loading ? <Spinner /> : view.length === 0 ? (
            <div className="empty-state">{rows.length ? 'Eşleşen kayıt yok.' : 'Henüz kayıt yok.'}</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  {canDrag && <th className="col-drag" />}
                  {showCheck && <th className="col-check"><input type="checkbox" aria-label="Tümünü seç" checked={allSel}
                    onChange={(e) => setSel(e.target.checked ? view.map((r) => r[idKey]) : [])} /></th>}
                  {config.columns.map((c) => (
                    <th key={c.key} className="sortable" onClick={() => clickSort(c.key)}>
                      {c.label}<span className="sort-ind">{sort?.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}</span>
                    </th>
                  ))}
                  {t && <th>{t.label || 'Yayın'}</th>}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {view.map((row) => {
                  const id = row[idKey]
                  return (
                    <tr key={id} className={`${sel.includes(id) ? 'is-selected' : ''} ${dragOver === id ? 'drag-over' : ''}`}
                      draggable={canDrag}
                      onDragStart={() => { dragId.current = id }}
                      onDragOver={(e) => { if (canDrag) { e.preventDefault(); setDragOver(id) } }}
                      onDragLeave={() => setDragOver((d) => d === id ? null : d)}
                      onDrop={(e) => { e.preventDefault(); dropOn(row) }}
                      onDragEnd={() => setDragOver(null)}>
                      {canDrag && <td className="col-drag" title="Sürükleyerek sırala">⋮⋮</td>}
                      {showCheck && <td className="col-check"><input type="checkbox" checked={sel.includes(id)}
                        onChange={() => setSel((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id])} /></td>}
                      {config.columns.map((c) => (
                        <td key={c.key}>{c.render ? c.render(row) : (c.badge ? <Badge value={row[c.key]} /> : String((config.fields || []).find((f) => f.key === c.key && f.options)?.options.find((o) => o.value === row[c.key])?.label ?? row[c.key] ?? ''))}</td>
                      ))}
                      {t && (
                        <td>
                          <label className="switch" title={isLive(row, config) ? 'Pasif yap' : 'Aktif yap'}>
                            <input type="checkbox" checked={!!isLive(row, config)} disabled={!canWrite} onChange={() => toggleRow(row)} />
                            <span />
                          </label>
                          {isScheduled(row, config) && <span className="badge scheduled" title={fmtDate(row[config.scheduleField])}>⏱ {fmtDate(row[config.scheduleField])}</span>}
                        </td>
                      )}
                      <td className="actions">
                        {config.fields && (canWrite ? <button className="btn icon-btn" onClick={() => openEdit(row)}><Icon name="edit" /> Düzenle</button>
                          : <button className="btn icon-btn" onClick={() => openEdit(row)} disabled={!config.allowViewOnly}><Icon name="eye" /> Görüntüle</button>)}
                        {' '}
                        {config.rowActions?.(row, load)}
                        {' '}
                        {canDelete && config.allowDelete !== false && (
                          <button className="btn danger icon-btn" onClick={() => handleDelete(row)}><Icon name="trash" /> Sil</button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {editing && config.fields && (
        <Modal title={editing[idKey] ? `${config.title} — Düzenle` : `${config.title} — Yeni`} onClose={() => setEditing(null)} width={config.modalWidth}>
          <form onSubmit={handleSave}>
            <ErrorBox message={error} />
            <FormGrid fields={config.fields} values={editing} setValues={setEditing} dynamicOptions={dynamicOptions} />
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setEditing(null)}>Vazgeç</button>
              <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
