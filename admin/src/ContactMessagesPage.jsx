// İletişim formu mesajları: liste, okundu işaretleme, silme.
import { useEffect, useState } from 'react'
import { api } from './api.js'
import { Icon, Badge, ErrorBox, SuccessBox, Spinner, useFlash } from './components.jsx'
import { useAuth, hasPerm } from './auth.jsx'

export function ContactMessagesPage() {
  const { user } = useAuth()
  const canDelete = hasPerm(user, 'messages.delete')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [flash, setFlash] = useFlash()
  const [open, setOpen] = useState(null)

  async function load() {
    setLoading(true)
    try { setRows(await api.get('/contact-messages')) } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function markRead(row) {
    if (row.read) return
    try {
      await api.put(`/contact-messages/${row.id}/read`, {})
      setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, read: 1 } : r))
    } catch {}
  }

  async function handleDelete(row) {
    if (!window.confirm('Bu mesajı silmek istediğinize emin misiniz?')) return
    try {
      await api.del(`/contact-messages/${row.id}`)
      setFlash({ type: 'success', text: 'Silindi.' })
      await load()
    } catch (e) {
      setFlash({ type: 'error', text: e.message })
    }
  }

  return (
    <div>
      <div className="toolbar"><h2>İletişim Mesajları</h2></div>
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      <ErrorBox message={error} />
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        {loading ? <Spinner /> : rows.length === 0 ? (
          <div className="empty-state">Henüz mesaj yok.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th></th><th>Ad</th><th>E-posta</th><th>Konu</th><th>Tarih</th><th></th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} style={{ fontWeight: row.read ? 400 : 700 }}>
                  <td>{!row.read && <Badge value="yeni" />}</td>
                  <td>{row.name}</td>
                  <td>{row.email}</td>
                  <td>{row.topic}</td>
                  <td>{String(row.created_at).slice(0, 16)}</td>
                  <td className="actions">
                    <button className="btn" onClick={() => { setOpen(row); markRead(row) }}>Görüntüle</button>
                    {' '}
                    {canDelete && <button className="btn danger" onClick={() => handleDelete(row)}><Icon name="trash" /> Sil</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null) }}>
          <div className="modal-box" style={{ width: 560 }}>
            <h3>{open.name} — {open.topic}</h3>
            <p className="small-muted">{open.email} · {String(open.created_at).slice(0, 16)}</p>
            <p style={{ whiteSpace: 'pre-wrap' }}>{open.message}</p>
            <div className="modal-footer">
              <button className="btn" onClick={() => setOpen(null)}>Kapat</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
