// Roller & Yetkiler: rol listesi + modül × eylem yetki matrisi. Sistem rolleri salt okunur.
// Backend aynı kuralları zorunlu kılar (kendinde olmayan yetkiyi veremezsin, kullanımdaki rol silinmez).
import { useEffect, useState, useCallback } from 'react'
import { api } from './api.js'
import { Modal, Icon, ErrorBox, SuccessBox, useFlash } from './components.jsx'
import { useAuth, hasPerm } from './auth.jsx'

const ACTIONS = [['view', 'Görüntüle'], ['edit', 'Ekle / Düzenle'], ['delete', 'Sil']]

export default function RolesPage() {
  const { user } = useAuth()
  const [roles, setRoles] = useState([])
  const [modules, setModules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [flash, setFlash] = useFlash()
  const canWrite = hasPerm(user, 'roles.edit')
  const canDelete = hasPerm(user, 'roles.delete')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [r, m] = await Promise.all([api.get('/roles'), api.get('/roles/modules')])
      setRoles(r); setModules(m); setError(null)
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const has = (p) => editing.permissions.includes(p)
  const mine = (p) => user.role === 'admin' || user.permissions?.includes(p)
  function toggle(p) {
    setEditing((e) => {
      let s = new Set(e.permissions)
      const [mod, act] = p.split('.')
      if (s.has(p)) {
        s.delete(p)
        if (act === 'view') { s.delete(`${mod}.edit`); s.delete(`${mod}.delete`) }
      } else {
        s.add(p)
        if (act !== 'view') s.add(`${mod}.view`)
      }
      return { ...e, permissions: [...s] }
    })
  }
  function toggleCol(act) {
    const ps = modules.filter((m) => m.actions.includes(act)).map((m) => `${m.key}.${act}`).filter(mine)
    const all = ps.every(has)
    setEditing((e) => {
      const s = new Set(e.permissions)
      for (const p of ps) {
        if (all) { s.delete(p); if (act === 'view') { const m = p.split('.')[0]; s.delete(`${m}.edit`); s.delete(`${m}.delete`) } }
        else { s.add(p); s.add(p.replace(/\.\w+$/, '.view')) }
      }
      return { ...e, permissions: [...s] }
    })
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const body = { key: editing.key, name: editing.name, description: editing.description || '', permissions: editing.permissions }
      if (editing.isNew) await api.post('/roles', body)
      else await api.put(`/roles/${editing.key}`, body)
      setEditing(null); setFlash({ type: 'success', text: 'Rol kaydedildi.' }); await load()
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }
  async function remove(r) {
    if (!window.confirm(`"${r.name}" rolü silinsin mi?`)) return
    try { await api.del(`/roles/${r.key}`); setFlash({ type: 'success', text: 'Silindi.' }); await load() }
    catch (err) { setFlash({ type: 'error', text: err.message }) }
  }

  const readOnly = editing && (editing.is_system || !canWrite)
  return (
    <div>
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      {!editing && <ErrorBox message={loading ? null : error} />}
      <div className="toolbar" style={{ padding: '0 0 16px' }}>
        <h2>Roller & Yetkiler <span className="count-pill">{roles.length}</span></h2>
        <div className="actions">
          {canWrite && <button className="btn primary" onClick={() => setEditing({ isNew: true, key: '', name: '', description: '', permissions: [] })}><Icon name="plus" /> Yeni rol</button>}
        </div>
      </div>
      {loading ? <div className="loading-box">Yükleniyor…</div> : (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead><tr><th>Rol</th><th>Açıklama</th><th>Yetki sayısı</th><th>Kullanıcı</th><th /></tr></thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.key}>
                  <td><strong>{r.name}</strong> <span className="small-muted">({r.key})</span>{r.is_system ? <span className="small-muted"> · sistem</span> : null}</td>
                  <td>{r.description}</td>
                  <td>{r.permissions.length}</td>
                  <td>{r.user_count}</td>
                  <td className="actions">
                    <button className="btn compact" onClick={() => setEditing({ ...r })}><Icon name="edit" /> {r.is_system || !canWrite || !r.assignable ? 'İncele' : 'Düzenle'}</button>
                    {canDelete && !r.is_system && r.assignable && <button className="btn compact danger" onClick={() => remove(r)}><Icon name="trash" /> Sil</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing.isNew ? 'Yeni rol' : `Rol: ${editing.name}`} width={820} onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <ErrorBox message={error} />
            <div className="form-grid">
              <div className="field">
                <label htmlFor="r-name">Rol adı</label>
                <input id="r-name" required maxLength={80} disabled={readOnly} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="r-key">Anahtar</label>
                <input id="r-key" required pattern="[a-z0-9_\-]{2,40}" disabled={!editing.isNew} value={editing.key}
                  onChange={(e) => setEditing({ ...editing, key: e.target.value.toLowerCase() })} />
                <span className="small-muted">Küçük harf, rakam, - ve _ (sonradan değişmez)</span>
              </div>
              <div className="field full">
                <label htmlFor="r-desc">Açıklama</label>
                <input id="r-desc" maxLength={300} disabled={readOnly} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
            </div>
            <div style={{ overflowX: "auto", marginTop: 12 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Modül</th>
                    {ACTIONS.map(([a, l]) => (
                      <th key={a} style={{ textAlign: 'center' }}>
                        {readOnly ? l : <button type="button" className="btn compact ghost" title="Tüm sütunu seç/kaldır" onClick={() => toggleCol(a)}>{l}</button>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modules.map((m) => (
                    <tr key={m.key}>
                      <td>{m.label}</td>
                      {ACTIONS.map(([a, l]) => {
                        const p = `${m.key}.${a}`
                        return (
                          <td key={a} style={{ textAlign: 'center' }}>
                            {m.actions.includes(a) ? (
                              <input type="checkbox" aria-label={`${m.label} ${l}`} checked={has(p)}
                                disabled={readOnly || !mine(p)} onChange={() => toggle(p)} />
                            ) : <span className="small-muted">-</span>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-actions" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Kapat</button>
              {!readOnly && <button className="btn primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>}
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
