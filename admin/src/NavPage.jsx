// Menü (nav_items) için özel sayfa: genel CrudPage'in düz/tek-sıralı tablosu yerine
// gruba göre ağaç (tree) görünümü — her grup kendi kartında, kendi içinde sıralanır,
// gruplar da birbirine göre sıralanabilir (group_sort_order). Düzenlemede bağlantı
// "site içi sayfa" (slug) veya "harici/özel adres" (serbest url) olarak seçilebilir.
import { useEffect, useState, useCallback, useRef } from 'react'
import { api } from './api.js'
import { Modal, Icon, ErrorBox, SuccessBox, useFlash } from './components.jsx'
import { useAuth, hasPerm } from './auth.jsx'

const emptyItem = { group_key: '', group_label: '', slug: '', label: '', link_type: 'internal', url: '', sort_order: 0, group_sort_order: 0, status: 1, target: '_self', location: 'header,footer' }
const LINK_TYPES = [['internal', 'Site içi sayfa (slug)'], ['module', 'Modül (Haberler, İletişim…)'], ['external', 'Harici / özel adres']]
const MODULES = [['/haberler', 'Haberler'], ['/iletisim', 'İletişim'], ['/', 'Ana sayfa']]
const hasLoc = (row, l) => String(row.location || '').split(',').includes(l)
// Üst öğeler sırayla, her birinin hemen altında kendi alt öğeleri.
function sortTree(items) {
  const s = [...items].sort((a, b) => a.sort_order - b.sort_order)
  const ids = new Set(s.map((i) => i.id))
  const top = s.filter((i) => !i.parent_id || !ids.has(i.parent_id))
  return top.flatMap((t) => [t, ...s.filter((c) => c.parent_id === t.id)])
}

function groupRows(rows) {
  const byKey = new Map()
  const order = []
  for (const r of rows) {
    if (!byKey.has(r.group_key)) { byKey.set(r.group_key, { key: r.group_key, label: r.group_label, group_sort_order: r.group_sort_order, items: [] }); order.push(r.group_key) }
    byKey.get(r.group_key).items.push(r)
  }
  return order.map((k) => byKey.get(k)).sort((a, b) => a.group_sort_order - b.group_sort_order)
}

export function NavPage() {
  const { user } = useAuth()
  const canWrite = hasPerm(user, 'nav.edit')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [flash, setFlash] = useFlash()
  const dragItem = useRef(null) // { id, groupKey } sürüklenen öğe
  const dragGroup = useRef(null) // sürüklenen grup anahtarı

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try { setRows(await api.get('/nav')) }
    catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const groups = groupRows(rows)

  async function saveReorder(ids, groupIds) {
    try {
      if (ids) await api.post('/nav/reorder', { ids })
      if (groupIds) {
        // Grup sırasını her grubun ilk öğesi üzerinden group_sort_order güncelleyerek yansıt
        await Promise.all(groupIds.flatMap((key, i) => rows.filter((r) => r.group_key === key).map((r) =>
          api.put(`/nav/${r.id}`, { ...r, group_sort_order: i }))))
      }
      setFlash({ type: 'success', text: 'Sıralama kaydedildi.' })
      await load()
    } catch (e) { setFlash({ type: 'error', text: e.message }); load() }
  }

  function onItemDrop(targetId, groupKey) {
    const from = dragItem.current
    dragItem.current = null
    if (!from || from.groupKey !== groupKey || from.id === targetId) return
    const ids = rows.filter((r) => r.group_key === groupKey).map((r) => r.id)
    const a = ids.indexOf(from.id), b = ids.indexOf(targetId)
    ids.splice(b, 0, ids.splice(a, 1)[0])
    const rest = rows.filter((r) => r.group_key !== groupKey)
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]))
    const reordered = ids.map((id, i) => ({ ...byId[id], sort_order: i }))
    setRows([...rest, ...reordered])
    saveReorder(rows.map((r) => r.group_key === groupKey ? reordered[ids.indexOf(r.id)] : r).map((r) => r.id))
  }

  function onGroupDrop(targetKey) {
    const from = dragGroup.current
    dragGroup.current = null
    if (!from || from === targetKey) return
    const keys = groups.map((g) => g.key)
    const a = keys.indexOf(from), b = keys.indexOf(targetKey)
    keys.splice(b, 0, keys.splice(a, 1)[0])
    saveReorder(null, keys)
  }

  function openCreate(groupKey, groupLabel) {
    setEditing({ ...emptyItem, group_key: groupKey || '', group_label: groupLabel || '' })
  }
  function openEdit(row) { setEditing({ ...row }) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const body = { ...editing }
      if (!body.group_key || !body.group_label) throw new Error('Grup anahtarı ve etiketi zorunlu')
      if (!body.label) throw new Error('Bağlantı etiketi zorunlu')
      if (!hasLoc(body, 'header') && !hasLoc(body, 'footer')) throw new Error('En az bir konum (üst menü / alt bilgi) seçin')
      if (body.link_type !== 'internal') {
        if (!body.url) throw new Error('Adres zorunlu')
        body.slug = ''
      } else {
        if (!body.slug) throw new Error('Slug zorunlu')
        body.url = ''
      }
      if (body.id) await api.put(`/nav/${body.id}`, body)
      else await api.post('/nav', body)
      setEditing(null)
      setFlash({ type: 'success', text: 'Kaydedildi.' })
      await load()
    } catch (e) { setError(e.message) }
    finally { setSaving(false) }
  }

  async function toggleStatus(row) {
    try { await api.put(`/nav/${row.id}`, { ...row, status: row.status ? 0 : 1 }); await load() }
    catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  async function handleDelete(row) {
    const kids = rows.filter((r) => r.parent_id === row.id)
    if (!window.confirm(kids.length ? `"${row.label}" ve altındaki ${kids.length} öğe silinecek. Emin misiniz?` : `"${row.label}" silinsin mi?`)) return
    try {
      for (const k of kids) await api.del(`/nav/${k.id}`)
      await api.del(`/nav/${row.id}`); setFlash({ type: 'success', text: 'Silindi.' }); await load()
    } catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  async function setGroupStatus(g, status) {
    try { for (const r of g.items) if (!!r.status !== !!status) await api.put(`/nav/${r.id}`, { ...r, status }); await load() }
    catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  async function deleteGroup(g) {
    if (!window.confirm(`"${g.label}" grubu ve içindeki ${g.items.length} öğe silinecek. Emin misiniz?`)) return
    try { for (const r of g.items) await api.del(`/nav/${r.id}`); setFlash({ type: 'success', text: 'Grup silindi.' }); await load() }
    catch (e) { setFlash({ type: 'error', text: e.message }) }
  }

  return (
    <div>
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      <ErrorBox message={loading ? null : error} />
      <div className="toolbar" style={{ padding: '0 0 16px' }}>
        <h2>Menü (Navigasyon) <span className="count-pill">{rows.length}</span></h2>
        <div className="actions">
          {canWrite && <button className="btn primary" onClick={() => openCreate('', '')}><Icon name="plus" /> Yeni grup / öğe</button>}
        </div>
      </div>
      {loading ? <div className="loading-box">Yükleniyor…</div> : (
        <div className="nav-tree">
          {groups.map((g) => (
            <div key={g.key} className="card nav-tree-group" draggable={canWrite}
              onDragStart={() => { dragGroup.current = g.key }}
              onDragOver={(e) => canWrite && e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onGroupDrop(g.key) }}>
              <div className="nav-tree-group-head">
                <span className="nav-tree-drag" title="Sürükleyerek grubu sırala">⋮⋮</span>
                <strong>{g.label}</strong>
                <span className="small-muted">({g.key})</span>
                {(() => { const on = g.items.some((r) => r.status); return <>
                  <span className={`badge ${on ? 'success' : ''}`} style={{ marginLeft: 'auto' }}>{on ? 'Aktif' : 'Pasif'}</span>
                  {canWrite && g.items.length > 0 && <button className="btn compact" onClick={() => setGroupStatus(g, on ? 0 : 1)}>{on ? 'Grubu pasif yap' : 'Grubu aktif yap'}</button>}
                </> })()}
                {canWrite && <button className="btn compact ghost"
                  onClick={() => openCreate(g.key, g.label)}>+ Alt öğe</button>}
                {canWrite && g.items.length > 0 && <button className="btn compact danger" onClick={() => deleteGroup(g)}><Icon name="trash" /> Grubu sil</button>}
              </div>
              <ul className="nav-tree-items">
                {sortTree(g.items).map((it) => (
                  <li key={it.id} className="nav-tree-item" style={{ ...(it.parent_id ? { marginLeft: 28 } : {}), ...(it.status ? {} : { opacity: .55 }) }} draggable={canWrite}
                    onDragStart={() => { dragItem.current = { id: it.id, groupKey: g.key } }}
                    onDragOver={(e) => canWrite && e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); onItemDrop(it.id, g.key) }}>
                    <span className="nav-tree-drag" title="Sürükleyerek sırala">⋮⋮</span>
                    <span className="nav-tree-label">{it.parent_id ? '↳ ' : ''}{it.label}</span>
                    {it.link_type === 'internal'
                      ? <span className="small-muted">/{g.key}/{it.slug}</span>
                      : <span className="badge" title={it.url}>{it.link_type === 'module' ? 'modül' : 'harici'}: {it.url}</span>}
                    {hasLoc(it, 'header') && <span className="badge">Üst</span>}
                    {hasLoc(it, 'footer') && <span className="badge">Alt</span>}
                    {it.target === '_blank' && <span className="badge" title="Yeni sekmede açılır">↗</span>}
                    <span className="actions">
                      {canWrite && <label className="small-muted" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
                        <input type="checkbox" role="switch" className="toggle" checked={!!it.status} onChange={() => toggleStatus(it)} />
                        {it.status ? 'Aktif' : 'Pasif'}</label>}
                      {canWrite && <button className="btn compact" onClick={() => openEdit(it)}><Icon name="edit" /> Düzenle</button>}
                      {canWrite && <button className="btn compact danger" onClick={() => handleDelete(it)}><Icon name="trash" /> Sil</button>}
                    </span>
                  </li>
                ))}
                {g.items.length === 0 && <li className="small-muted" style={{ padding: '8px 0' }}>Bu grupta öğe yok.</li>}
              </ul>
            </div>
          ))}
          {groups.length === 0 && <div className="empty-state">Henüz menü öğesi yok.</div>}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Menü öğesi — Düzenle' : 'Menü öğesi — Yeni'} onClose={() => setEditing(null)}>
          <form onSubmit={handleSave}>
            <ErrorBox message={error} />
            <div className="form-grid">
              <div className="field">
                <label>Grup anahtarı *</label>
                <input value={editing.group_key} onChange={(e) => setEditing((p) => ({ ...p, group_key: e.target.value }))} placeholder="örn. muze" />
              </div>
              <div className="field">
                <label>Grup etiketi *</label>
                <input value={editing.group_label} onChange={(e) => setEditing((p) => ({ ...p, group_label: e.target.value }))} placeholder="örn. Müze" />
              </div>
              <div className="field">
                <label>Bağlantı etiketi *</label>
                <input value={editing.label} onChange={(e) => setEditing((p) => ({ ...p, label: e.target.value }))} />
              </div>
              <div className="field full">
                <label>Bağlantı türü</label>
                <div className="checkbox-row" style={{ gap: 16 }}>
                  {LINK_TYPES.map(([v, t]) => (
                    <label key={v}><input type="radio" name="lt" checked={(editing.link_type || 'internal') === v}
                      onChange={() => setEditing((p) => ({ ...p, link_type: v }))} /> {t}</label>
                  ))}
                </div>
              </div>
              {editing.link_type === 'module' ? (
                <div className="field full">
                  <label>Modül *</label>
                  <select value={editing.url} onChange={(e) => setEditing((p) => ({ ...p, url: e.target.value }))}>
                    <option value="">Seçin…</option>
                    {MODULES.map(([v, t]) => <option key={v} value={v}>{t} ({v})</option>)}
                  </select>
                </div>
              ) : editing.link_type === 'external' ? (
                <div className="field full">
                  <label>Adres (URL) *</label>
                  <input value={editing.url} onChange={(e) => setEditing((p) => ({ ...p, url: e.target.value }))}
                    placeholder="https://… veya /ozel-sayfa veya mailto:… veya tel:…" />
                  <div className="hint">Herhangi bir adrese yönlendirebilirsiniz: tam URL, site içi yol, e-posta veya telefon.</div>
                </div>
              ) : (
                <div className="field full">
                  <label>Slug *</label>
                  <input value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="örn. hakkimizda" />
                  <div className="hint">Nihai yol: /{editing.group_key || 'grup'}/{editing.slug || 'slug'}</div>
                </div>
              )}
              <div className="field">
                <label>Üst öğe (alt menü)</label>
                <select value={editing.parent_id || 0} onChange={(e) => setEditing((p) => ({ ...p, parent_id: Number(e.target.value) }))}>
                  <option value={0}>— Yok (grubun doğrudan öğesi) —</option>
                  {rows.filter((r) => r.group_key === editing.group_key && !r.parent_id && r.id !== editing.id)
                    .map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Konum</label>
                <div className="checkbox-row" style={{ gap: 16 }}>
                  {[['header', 'Üst menü'], ['footer', 'Alt bilgi (footer)']].map(([l, t]) => (
                    <label key={l}><input type="checkbox" checked={hasLoc(editing, l)} onChange={(e) => setEditing((p) => {
                      const set = new Set(String(p.location || '').split(',').filter(Boolean))
                      e.target.checked ? set.add(l) : set.delete(l)
                      return { ...p, location: [...set].join(',') }
                    })} /> {t}</label>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>Açılış</label>
                <select value={editing.target || '_self'} onChange={(e) => setEditing((p) => ({ ...p, target: e.target.value }))}>
                  <option value="_self">Aynı pencere</option>
                  <option value="_blank">Yeni sekme</option>
                </select>
              </div>
              <div className="field">
                <label className="switch-row">
                  <input type="checkbox" role="switch" className="toggle" checked={!!editing.status}
                    onChange={(e) => setEditing((p) => ({ ...p, status: e.target.checked ? 1 : 0 }))} />
                  {editing.status ? 'Aktif' : 'Pasif'}
                </label>
              </div>
            </div>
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
