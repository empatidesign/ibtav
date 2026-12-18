// Kendi şifresini değiştirme (tüm roller erişebilir).
import { useState } from 'react'
import { api, setToken } from './api.js'
import { ErrorBox, SuccessBox } from './components.jsx'

export function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (newPassword !== confirm) { setError('Yeni şifreler eşleşmiyor'); return }
    setBusy(true)
    try {
      const r = await api.post('/auth/change-password', { currentPassword, newPassword })
      if (r?.token) setToken(r.token)
      setSuccess('Şifreniz güncellendi.')
      setCurrentPassword(''); setNewPassword(''); setConfirm('')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420 }}>
      <div className="toolbar"><h2>Şifre Değiştir</h2></div>
      <ErrorBox message={error} />
      <SuccessBox message={success} />
      <form onSubmit={handleSubmit}>
        <div className="field" style={{ marginBottom: 14 }}>
          <label>Mevcut şifre</label>
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="field" style={{ marginBottom: 14 }}>
          <label>Yeni şifre</label>
          <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="field" style={{ marginBottom: 14 }}>
          <label>Yeni şifre (tekrar)</label>
          <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Güncelleniyor…' : 'Şifreyi güncelle'}</button>
      </form>
    </div>
  )
}
