// Medya kütüphanesi: yükleme (multer upload), grid görünüm, silme.
import { useEffect, useState, useRef } from 'react'
import { api } from './api.js'
import { thumbOf } from './editors.jsx'
import { Icon, ErrorBox, SuccessBox, Spinner, useFlash } from './components.jsx'
import { useAuth, hasPerm } from './auth.jsx'

export function MediaPage() {
  const { user } = useAuth()
  const canWrite = hasPerm(user, 'media.edit')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [flash, setFlash] = useFlash()
  const fileRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  async function load() {
    setLoading(true)
    try { setItems(await api.get('/media')) } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  // Toplu yükleme: 3'erli paketler halinde gönderilir (sunucu her dosyayı sharp ile işler),
  // ilerleme gösterilir, hatalı dosyalar diğerlerini durdurmaz.
  async function uploadFiles(fileList) {
    const files = [...(fileList || [])].filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    setUploading({ done: 0, total: files.length })
    setError(null)
    const errs = []; let ok = 0
    for (let i = 0; i < files.length; i += 3) {
      const form = new FormData()
      files.slice(i, i + 3).forEach((f) => form.append('files', f))
      try {
        const r = await api.upload('/media', form)
        ok += r.items?.length || 1
        ;(r.errors || []).forEach((x) => errs.push(`${x.name}: ${x.error}`))
      } catch (e) { errs.push(e.message) }
      setUploading({ done: Math.min(i + 3, files.length), total: files.length })
    }
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
    if (errs.length) setError(errs.join(' | '))
    if (ok) setFlash({ type: 'success', text: `${ok} görsel yüklendi ve optimize edildi.` })
    await load()
  }
  const handleUpload = (e) => uploadFiles(e.target.files)

  async function handleDelete(item) {
    if (!window.confirm('Bu görseli silmek istediğinize emin misiniz?')) return
    try {
      await api.del(`/media/${item.id}`)
      setFlash({ type: 'success', text: 'Silindi.' })
      await load()
    } catch (e) {
      setFlash({ type: 'error', text: e.message })
    }
  }

  function copyUrl(url) {
    navigator.clipboard?.writeText(url)
    setFlash({ type: 'success', text: 'URL kopyalandı: ' + url })
  }

  return (
    <div>
      <div className="toolbar">
        <h2>Medya Kütüphanesi</h2>
        {canWrite && (
          <div className="actions">
            <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" style={{ display: 'none' }} onChange={handleUpload} />
            <button className="btn primary" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? `Yükleniyor… ${uploading.done}/${uploading.total}` : '+ Görsel yükle (çoklu)'}
            </button>
          </div>
        )}
      </div>
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      <ErrorBox message={error} />
      {canWrite && <div className={`media-drop ${dragOver ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)} onDrop={(e) => { e.preventDefault(); setDragOver(false); uploadFiles(e.dataTransfer.files) }}>
        Görselleri buraya sürükleyip bırakın (toplu, en fazla 15 MB/dosya). Sunucu otomatik olarak WebP'ye çevirir, küçültür ve EXIF/konum bilgisini siler.
        {uploading && <progress max={uploading.total} value={uploading.done} />}
      </div>}
      {loading ? <Spinner /> : items.length === 0 ? (
        <div className="card"><div className="empty-state">Henüz görsel yok.</div></div>
      ) : (
        <div className="media-grid">
          {items.map((it) => (
            <div key={it.id} className="card media-card">
              <img className="media-thumb" loading="lazy" src={thumbOf(it.url)} onError={(e) => { if (!e.currentTarget.src.endsWith(it.url)) e.currentTarget.src = it.url }} alt={it.alt || it.filename} />
              <div className="small-muted media-url">{it.url}</div>
              <div className="media-actions">
                <button className="btn compact" onClick={() => copyUrl(it.url)}>Kopyala</button>
                {canWrite && <button className="btn danger compact" onClick={() => handleDelete(it)}><Icon name="trash" /> Sil</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
