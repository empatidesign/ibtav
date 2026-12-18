// Gelişmiş form editörleri: görsel kırpma/boyutlandırma/WebP, görsel alanı, galeri, zengin metin.
// Harici bağımlılık yok: canvas + contentEditable + HTML5 drag&drop.
import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import { Modal } from './components.jsx'

// ---------- yardımcılar ----------
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Görsel açılamadı'))
    img.src = src
  })
}

// Dosyayı (opsiyonel kırpma/boyutla) istenen formata çevirip /media'ya yükler, url döner.
async function uploadBlob(blob, name) {
  const form = new FormData()
  form.append('file', blob, name)
  const r = await api.upload('/media', form)
  return r.url
}

function canvasToBlob(canvas, format, quality) {
  return new Promise((res) => canvas.toBlob(res, format, quality))
}

const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

// Hızlı yol: kırpmadan max genişliğe küçült + webp (toplu galeri yüklemede kullanılır)
export async function quickUpload(file, { maxWidth = 1920, format = 'image/webp', quality = 0.85 } = {}) {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const scale = Math.min(1, maxWidth / img.naturalWidth)
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * scale)
    c.height = Math.round(img.naturalHeight * scale)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const blob = await canvasToBlob(c, format, quality)
    const base = file.name.replace(/\.[^.]+$/, '')
    return uploadBlob(blob, `${base}.${EXT[format]}`)
  } finally { URL.revokeObjectURL(url) }
}

// ---------- Görsel editörü (kırp / döndür / boyut / format) ----------
const ASPECTS = [
  { label: 'Serbest', v: 0 }, { label: '16:9', v: 16 / 9 }, { label: '4:3', v: 4 / 3 },
  { label: '1:1', v: 1 }, { label: '3:4', v: 3 / 4 }, { label: 'OG 1200×630', v: 1200 / 630 },
]

export function ImageEditor({ src, fileName = 'gorsel', onDone, onClose, defaultAspect = 0 }) {
  const [img, setImg] = useState(null)
  const [rot, setRot] = useState(0)
  const [aspect, setAspect] = useState(defaultAspect)
  const [crop, setCrop] = useState(null) // görüntü (rotasyon sonrası) koordinatlarında {x,y,w,h}
  const [outW, setOutW] = useState(1600)
  const [format, setFormat] = useState('image/webp')
  const [quality, setQuality] = useState(92) // sunucu tekrar kodladığı için yüksek tut
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const boxRef = useRef(null)
  const drag = useRef(null)

  useEffect(() => { loadImage(src).then(setImg).catch((e) => setErr(e.message)) }, [src])

  // Döndürülmüş kaynak boyutları
  const sw = img ? (rot % 180 ? img.naturalHeight : img.naturalWidth) : 0
  const sh = img ? (rot % 180 ? img.naturalWidth : img.naturalHeight) : 0

  // Görsel/oran/rotasyon değişince kırpmayı ortala
  useEffect(() => {
    if (!img) return
    let w = sw, h = sh
    if (aspect) { if (w / h > aspect) w = h * aspect; else h = w / aspect }
    setCrop({ x: (sw - w) / 2, y: (sh - h) / 2, w, h })
    setOutW((v) => Math.min(v || 1600, Math.round(w)) || Math.round(w))
  }, [img, aspect, rot]) // eslint-disable-line react-hooks/exhaustive-deps

  // Önizleme ölçeği
  // Önizleme hem genişliğe hem ekran yüksekliğine sığar
  const maxH = Math.max(220, Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.45))
  const scale = sw ? Math.min(1, 560 / sw, maxH / sh) : 1
  const viewW = sw * scale
  const viewH = sh * scale

  // Döndürülmüş görüntüyü canvas olarak üret (önizleme dataURL'i için)
  const [rotUrl, setRotUrl] = useState(null)
  useEffect(() => {
    if (!img) return
    if (!rot) { setRotUrl(src); return }
    const c = document.createElement('canvas')
    c.width = sw; c.height = sh
    const g = c.getContext('2d')
    g.translate(sw / 2, sh / 2); g.rotate((rot * Math.PI) / 180)
    g.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
    setRotUrl(c.toDataURL('image/png'))
  }, [img, rot]) // eslint-disable-line react-hooks/exhaustive-deps

  function onPointerDown(e, mode) {
    e.preventDefault(); e.stopPropagation()
    drag.current = { mode, sx: e.clientX, sy: e.clientY, c: { ...crop } }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp, { once: true })
  }
  function onMove(e) {
    const d = drag.current; if (!d) return
    const dx = (e.clientX - d.sx) / scale, dy = (e.clientY - d.sy) / scale
    let { x, y, w, h } = d.c
    if (d.mode === 'move') { x += dx; y += dy }
    else {
      w = Math.max(20, w + dx)
      h = aspect ? w / aspect : Math.max(20, h + dy)
    }
    w = Math.min(w, sw); h = Math.min(h, sh)
    if (aspect && h * aspect !== w) w = h * aspect
    x = Math.max(0, Math.min(x, sw - w)); y = Math.max(0, Math.min(y, sh - h))
    setCrop({ x, y, w, h })
  }
  function onUp() { drag.current = null; window.removeEventListener('pointermove', onMove) }

  async function apply() {
    setBusy(true); setErr(null)
    try {
      const src2 = await loadImage(rotUrl)
      const w = Math.max(1, Math.min(Math.round(outW), Math.round(crop.w)))
      const h = Math.round((crop.h / crop.w) * w)
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const g = c.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(src2, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h)
      const blob = await canvasToBlob(c, format, quality / 100)
      const url = await uploadBlob(blob, `${fileName.replace(/\.[^.]+$/, '')}.${EXT[format]}`)
      onDone(url)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const outH = crop ? Math.round((crop.h / crop.w) * Math.min(outW, crop.w)) : 0
  return (
    <Modal title="Görseli düzenle" onClose={onClose} width={640} className="modal-editor">
      <div className="img-editor">
        {err && <div className="alert error">{err}</div>}
        {!img || !crop || !rotUrl ? <div className="loading-box">Yükleniyor…</div> : (
          <div className="ie-stage" ref={boxRef} style={{ width: viewW, height: viewH }}>
            <img src={rotUrl} alt="" draggable={false} style={{ width: viewW, height: viewH }} />
            <div className="ie-crop" onPointerDown={(e) => onPointerDown(e, 'move')}
              style={{ left: crop.x * scale, top: crop.y * scale, width: crop.w * scale, height: crop.h * scale }}>
              <span className="ie-handle" onPointerDown={(e) => onPointerDown(e, 'resize')} />
            </div>
          </div>
        )}
        <div className="ie-controls">
          <div className="ie-row">
            <span className="small-muted">Oran:</span>
            {ASPECTS.map((a) => <button type="button" key={a.label} className={`btn compact ${aspect === a.v ? 'primary' : ''}`} onClick={() => setAspect(a.v)}>{a.label}</button>)}
          </div>
          <div className="ie-row">
            <button type="button" className="btn compact" onClick={() => setRot((r) => (r + 270) % 360)}>↺ Sola döndür</button>
            <button type="button" className="btn compact" onClick={() => setRot((r) => (r + 90) % 360)}>↻ Sağa döndür</button>
            <label className="small-muted">Genişlik (px)
              <input type="number" min="50" max={crop ? Math.round(crop.w) : 4000} value={outW} onChange={(e) => setOutW(e.target.valueAsNumber || 0)} style={{ width: 90, marginLeft: 6 }} />
            </label>
            <input type="range" min="100" max={crop ? Math.round(crop.w) : 4000} value={Math.min(outW, crop ? crop.w : outW)} onChange={(e) => setOutW(+e.target.value)} />
            <span className="small-muted">{Math.min(outW, crop ? Math.round(crop.w) : outW)}×{outH}</span>
          </div>
          <div className="ie-row">
            <label className="small-muted">Format
              <select value={format} onChange={(e) => setFormat(e.target.value)} style={{ marginLeft: 6, width: 'auto' }}>
                <option value="image/webp">WebP (önerilen)</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </label>
            {format !== 'image/png' && <label className="small-muted">Kalite {quality}%
              <input type="range" min="40" max="100" value={quality} onChange={(e) => setQuality(+e.target.value)} style={{ marginLeft: 6 }} />
            </label>}
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>Vazgeç</button>
          <button type="button" className="btn primary" disabled={busy || !crop} onClick={apply}>{busy ? 'Kaydediliyor…' : 'Uygula ve yükle'}</button>
        </div>
      </div>
    </Modal>
  )
}

// Sunucu her yüklemede x-sm.webp küçük önizleme üretir (eski dosyalarda yok, onError ile asıl görsele düşülür)
export const thumbOf = (url) => /^\/uploads\/.+\.webp$/.test(url) && !url.endsWith('-sm.webp') ? url.replace(/\.webp$/, '-sm.webp') : url

// ---------- Medya kütüphanesinden seçim ----------
export function MediaPicker({ onPick, onClose, multiple }) {
  const [items, setItems] = useState(null)
  const [sel, setSel] = useState([])
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const fileRef = useRef(null)
  useEffect(() => { api.get('/media').then(setItems).catch(() => setItems([])) }, [])
  const list = (items || []).filter((m) => !q || m.filename.toLowerCase().includes(q.toLowerCase()))
  function toggle(url) {
    if (!multiple) return onPick([url])
    setSel((s) => s.includes(url) ? s.filter((x) => x !== url) : [...s, url])
  }
  return (
    <Modal title="Medya kütüphanesi" onClose={onClose} width={900}>
      <div style={{ padding: '18px 30px' }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }}
        onDrop={(e) => { const f = e.dataTransfer.files?.[0]; if (f?.type.startsWith('image/')) { e.preventDefault(); setEdit({ src: URL.createObjectURL(f), name: f.name }) } }}>
        <div className="small-muted" style={{ marginBottom: 8 }}>Görseli bu pencereye sürükleyip bırakarak kırpıp yükleyebilirsiniz.</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input placeholder="Ara…" value={q} onChange={(e) => setQ(e.target.value)} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setEdit({ src: URL.createObjectURL(f), name: f.name }) }} />
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Yeni yükle + kırp</button>
        </div>
        {!items ? <div className="loading-box">Yükleniyor…</div> : list.length === 0 ? <div className="empty-state">Görsel yok.</div> : (
          <div className="picker-grid">
            {list.map((m) => (
              <button type="button" key={m.id} className={`picker-item ${sel.includes(m.url) ? 'on' : ''}`} onClick={() => toggle(m.url)}>
                <img src={thumbOf(m.url)} onError={(e) => { if (e.currentTarget.src !== location.origin + m.url) e.currentTarget.src = m.url }} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
      {edit && <ImageEditor src={edit.src} fileName={edit.name} onClose={() => setEdit(null)} onDone={(url) => { setEdit(null); onPick([url]) }} />}
      {multiple && <div className="modal-footer">
        <button type="button" className="btn" onClick={onClose}>Vazgeç</button>
        <button type="button" className="btn primary" disabled={!sel.length} onClick={() => onPick(sel)}>{sel.length} görseli ekle</button>
      </div>}
    </Modal>
  )
}

// ---------- Tek görsel alanı: sürükle-bırak + kırp + kütüphane ----------
export function ImageInput({ value, onChange, aspect = 0 }) {
  const [edit, setEdit] = useState(null) // {src, name}
  const [pick, setPick] = useState(false)
  const [over, setOver] = useState(false)
  const fileRef = useRef(null)

  function openFile(file) {
    if (!file || !file.type.startsWith('image/')) return
    setEdit({ src: URL.createObjectURL(file), name: file.name })
  }
  return (
    <div className={`img-input ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); openFile(e.dataTransfer.files?.[0]) }}>
      {value ? <img src={value} alt="" className="img-input-preview" /> : <div className="img-input-empty">Görseli buraya sürükleyin<br /><small>veya seçin</small></div>}
      <div className="img-input-actions">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="btn compact" onClick={() => fileRef.current?.click()}>Yükle</button>
        <button type="button" className="btn compact" onClick={() => setPick(true)}>Kütüphane</button>
        {value && <button type="button" className="btn compact" onClick={() => setEdit({ src: value, name: value.split('/').pop() })}>Kırp / Boyutlandır</button>}
        {value && <button type="button" className="btn compact danger" onClick={() => onChange('')}>Kaldır</button>}
      </div>
      <input className="img-input-url" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="/uploads/... veya /img/..." />
      {edit && <ImageEditor src={edit.src} fileName={edit.name} defaultAspect={aspect} onClose={() => setEdit(null)} onDone={(url) => { onChange(url); setEdit(null) }} />}
      {pick && <MediaPicker onClose={() => setPick(false)} onPick={(urls) => { onChange(urls[0]); setPick(false) }} />}
    </div>
  )
}

// ---------- Galeri: toplu yükleme, sürükle-sırala, kapak yap, kırp ----------
export function GalleryInput({ value, onChange, cover, onCover }) {
  const list = Array.isArray(value) ? value : []
  const [busy, setBusy] = useState(0)
  const [over, setOver] = useState(false)
  const [pick, setPick] = useState(false)
  const [edit, setEdit] = useState(null) // index
  const [sel, setSel] = useState([])
  const dragIdx = useRef(null)
  const fileRef = useRef(null)

  async function addFiles(files) {
    const imgs = [...files].filter((f) => f.type.startsWith('image/'))
    if (!imgs.length) return
    setBusy(imgs.length)
    const urls = []
    for (const f of imgs) {
      try { urls.push(await quickUpload(f)) } catch { /* tek dosya hatası diğerlerini durdurmasın */ }
      setBusy((b) => b - 1)
    }
    onChange([...list, ...urls])
  }
  function move(from, to) {
    if (from === to || from == null) return
    const a = [...list]; const [x] = a.splice(from, 1); a.splice(to, 0, x); onChange(a)
  }
  function removeSel() { onChange(list.filter((_, i) => !sel.includes(i))); setSel([]) }

  return (
    <div className={`gallery-input ${over ? 'over' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (e.dataTransfer.files?.length) { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) } }}>
      <div className="gallery-toolbar">
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
        <button type="button" className="btn compact primary" onClick={() => fileRef.current?.click()}>+ Toplu yükle</button>
        <button type="button" className="btn compact" onClick={() => setPick(true)}>Kütüphaneden ekle</button>
        {list.length > 0 && <label className="small-muted"><input type="checkbox" checked={sel.length === list.length} onChange={(e) => setSel(e.target.checked ? list.map((_, i) => i) : [])} /> Tümünü seç</label>}
        {sel.length > 0 && <button type="button" className="btn compact danger" onClick={removeSel}>Seçilenleri kaldır ({sel.length})</button>}
        {busy > 0 && <span className="small-muted">{busy} görsel yükleniyor (WebP'ye çevriliyor)…</span>}
      </div>
      {list.length === 0 ? <div className="img-input-empty">Görselleri buraya sürükleyip bırakın (çoklu seçim desteklenir)</div> : (
        <div className="gallery-grid-admin">
          {list.map((url, i) => (
            <div key={url + i} className={`g-item ${url === cover ? 'is-cover' : ''} ${sel.includes(i) ? 'sel' : ''}`} draggable
              onDragStart={() => { dragIdx.current = i }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { if (!e.dataTransfer.files?.length) { e.preventDefault(); e.stopPropagation(); move(dragIdx.current, i); dragIdx.current = null } }}>
              <img src={url} alt="" draggable={false} />
              <input type="checkbox" className="g-check" checked={sel.includes(i)} onChange={() => setSel((s) => s.includes(i) ? s.filter((x) => x !== i) : [...s, i])} />
              <span className="g-num">{i + 1}</span>
              {url === cover && <span className="g-cover-badge">Kapak</span>}
              <div className="g-actions">
                {onCover && url !== cover && <button type="button" title="Kapak yap" onClick={() => onCover(url)}>★</button>}
                <button type="button" title="Kırp" onClick={() => setEdit(i)}>✂</button>
                <button type="button" title="Sola" onClick={() => move(i, Math.max(0, i - 1))}>←</button>
                <button type="button" title="Sağa" onClick={() => move(i, Math.min(list.length - 1, i + 1))}>→</button>
                <button type="button" title="Kaldır" onClick={() => onChange(list.filter((_, j) => j !== i))}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="hint">Sürükleyerek sıralayın. ★ ile kapak görseli yapın. Yüklenen görseller otomatik WebP'ye çevrilir (en fazla 1920px).</div>
      {pick && <MediaPicker multiple onClose={() => setPick(false)} onPick={(urls) => { onChange([...list, ...urls]); setPick(false) }} />}
      {edit !== null && <ImageEditor src={list[edit]} fileName={list[edit].split('/').pop()} onClose={() => setEdit(null)}
        onDone={(url) => { const a = [...list]; if (cover === a[edit] && onCover) onCover(url); a[edit] = url; onChange(a); setEdit(null) }} />}
    </div>
  )
}

// ---------- Zengin metin editörü ----------
const TOOLS = [
  { cmd: 'bold', label: 'B', title: 'Kalın', style: { fontWeight: 700 } },
  { cmd: 'italic', label: 'I', title: 'İtalik', style: { fontStyle: 'italic' } },
  { cmd: 'underline', label: 'U', title: 'Altı çizili', style: { textDecoration: 'underline' } },
  { cmd: 'strikeThrough', label: 'S', title: 'Üstü çizili', style: { textDecoration: 'line-through' } },
  { sep: true },
  { cmd: 'formatBlock', arg: 'H2', label: 'H2', title: 'Başlık 2' },
  { cmd: 'formatBlock', arg: 'H3', label: 'H3', title: 'Başlık 3' },
  { cmd: 'formatBlock', arg: 'H4', label: 'H4', title: 'Başlık 4' },
  { cmd: 'formatBlock', arg: 'P', label: '¶', title: 'Paragraf' },
  { cmd: 'formatBlock', arg: 'BLOCKQUOTE', label: '❝', title: 'Alıntı' },
  { cmd: 'formatBlock', arg: 'PRE', label: '{ }', title: 'Kod bloğu' },
  { sep: true },
  { cmd: 'insertUnorderedList', label: '•≡', title: 'Madde listesi' },
  { cmd: 'insertOrderedList', label: '1≡', title: 'Numaralı liste' },
  { cmd: 'outdent', label: '⇠', title: 'Girintiyi azalt' },
  { cmd: 'indent', label: '⇢', title: 'Girinti' },
  { sep: true },
  { cmd: 'justifyLeft', label: '⇤', title: 'Sola hizala' },
  { cmd: 'justifyCenter', label: '↔', title: 'Ortala' },
  { cmd: 'justifyRight', label: '⇥', title: 'Sağa hizala' },
  { cmd: 'justifyFull', label: '☰', title: 'İki yana yasla' },
  { sep: true },
  { cmd: 'superscript', label: 'x²', title: 'Üst simge' },
  { cmd: 'subscript', label: 'x₂', title: 'Alt simge' },
  { cmd: 'foreColor', label: 'A', title: 'Yazı rengi', color: true },
  { cmd: 'hiliteColor', label: '▮', title: 'Vurgu rengi', color: true },
  { sep: true },
  { cmd: 'link', label: '🔗', title: 'Bağlantı (Ctrl+K)' },
  { cmd: 'unlink', label: '⛓', title: 'Bağlantıyı kaldır' },
  { cmd: 'image', label: '🖼', title: 'Görsel ekle' },
  { cmd: 'table', label: '▦', title: 'Tablo ekle' },
  { cmd: 'insertHorizontalRule', label: '―', title: 'Ayırıcı çizgi' },
  { sep: true },
  { cmd: 'undo', label: '↶', title: 'Geri al (Ctrl+Z)' },
  { cmd: 'redo', label: '↷', title: 'Yinele (Ctrl+Y)' },
  { cmd: 'removeFormat', label: '⌫', title: 'Biçimi temizle' },
]
const STATE_CMDS = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'superscript', 'subscript']
const SAFE_STYLE = /^(\s*(text-align:\s*(left|center|right|justify)|(background-)?color:\s*(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)))\s*;?)+$/i

// Yapıştırılan/üretilen HTML'den tehlikeli etiket ve öznitelikleri temizler.
export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html')
  const allowed = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE', 'IMG', 'DIV', 'SPAN', 'FIGURE', 'FIGCAPTION', 'HR', 'SUB', 'SUP', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'PRE', 'CODE', 'MARK'])
  const walk = (el) => {
    for (const ch of [...el.children]) {
      if (!allowed.has(ch.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(ch.tagName)) { ch.remove(); continue }
        walk(ch); ch.replaceWith(...ch.childNodes); continue // önce çocukları temizle, yoksa atlanıyorlardı
      }
      for (const a of [...ch.attributes]) {
        const n = a.name.toLowerCase()
        const ok = (n === 'href' && ch.tagName === 'A') || ((n === 'src' || n === 'alt') && ch.tagName === 'IMG') || n === 'target' || n === 'rel'
          || (n === 'style' && SAFE_STYLE.test(a.value.trim()))
          || (['TD', 'TH'].includes(ch.tagName) && (n === 'colspan' || n === 'rowspan') && /^\d{1,2}$/.test(a.value))
        if (!ok || (n !== 'alt' && /^\s*(javascript|vbscript|data):/i.test(a.value.replace(/[\s\u0000-\u001f]/g, '')))) ch.removeAttribute(a.name)
      }
      walk(ch)
    }
  }
  const root = doc.body.firstChild
  walk(root)
  return root.innerHTML
}

export function RichText({ value, onChange, minHeight = 220, compact }) {
  const ref = useRef(null)
  const [img, setImg] = useState(false)
  const [src, setSrc] = useState(false)
  const last = useRef(value)
  const [active, setActive] = useState({})
  const [full, setFull] = useState(false)
  const [count, setCount] = useState(0)

  function refresh() {
    const st = {}
    try { for (const c of STATE_CMDS) st[c] = document.queryCommandState(c) } catch { /* yok say */ }
    try { st.block = String(document.queryCommandValue('formatBlock') || '').toUpperCase() } catch { /* yok say */ }
    setActive(st)
  }
  useEffect(() => {
    const h = () => { if (ref.current && ref.current.contains(document.getSelection()?.anchorNode)) refresh() }
    document.addEventListener('selectionchange', h)
    return () => document.removeEventListener('selectionchange', h)
  }, [])
  useEffect(() => { setCount((ref.current?.innerText || (value || '').replace(/<[^>]+>/g, ' ')).trim().split(/\s+/).filter(Boolean).length) }, [value])
  useEffect(() => {
    if (!full) return
    const k = (e) => { if (e.key === 'Escape') setFull(false) }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [full])

  useEffect(() => {
    if (ref.current && value !== last.current) { ref.current.innerHTML = sanitizeHtml(value); last.current = value }
  }, [value])
  useEffect(() => { if (ref.current) ref.current.innerHTML = sanitizeHtml(value) }, [src]) // eslint-disable-line react-hooks/exhaustive-deps

  function emit() {
    const html = ref.current.innerHTML
    last.current = html
    onChange(html)
  }
  function run(t) {
    ref.current.focus()
    if (t.cmd === 'link') {
      const url = window.prompt('Bağlantı adresi (https://…)')
      if (url) document.execCommand('createLink', false, url)
    } else if (t.cmd === 'image') { setImg(true); return }
    else if (t.cmd === 'table') {
      const r = Math.min(20, Math.max(1, parseInt(window.prompt('Satır sayısı', '3'), 10) || 0))
      const c = Math.min(10, Math.max(1, parseInt(window.prompt('Sütun sayısı', '3'), 10) || 0))
      if (!r || !c) return
      const row = (tag) => `<tr>${`<${tag}>&nbsp;</${tag}>`.repeat(c)}</tr>`
      document.execCommand('insertHTML', false, `<table><thead>${row('th')}</thead><tbody>${row('td').repeat(Math.max(1, r - 1))}</tbody></table><p><br></p>`)
    } else if (t.color) {
      document.execCommand('styleWithCSS', false, true)
      document.execCommand(t.cmd, false, t.arg)
      document.execCommand('styleWithCSS', false, false)
    } else if (t.cmd === 'formatBlock' && active.block === t.arg && t.arg !== 'P') document.execCommand('formatBlock', false, 'P')
    else document.execCommand(t.cmd, false, t.arg)
    emit(); refresh()
  }
  function onKey(e) {
    if (!(e.ctrlKey || e.metaKey)) return
    const k = e.key.toLowerCase()
    if (k === 'k') { e.preventDefault(); run({ cmd: 'link' }) }
    else if (k === 's' && e.shiftKey) { e.preventDefault(); run({ cmd: 'strikeThrough' }) }
  }
  const tools = compact ? TOOLS.filter((t) => ['bold', 'italic', 'underline', 'link', 'unlink', 'removeFormat'].includes(t.cmd)) : TOOLS
  return (
    <div className={`rte ${full ? 'rte-full' : ''}`}>
      <div className="rte-bar">
        {tools.map((t, i) => t.sep ? <span key={i} className="rte-sep" /> : t.color ? (
          <label key={i} className="rte-color" title={t.title} style={{ opacity: src ? .4 : 1 }}>
            <span style={t.cmd === 'foreColor' ? { borderBottom: '3px solid #C9A227', fontWeight: 700 } : { background: '#fff3b0', padding: '0 3px' }}>{t.label}</span>
            <input type="color" disabled={src} defaultValue={t.cmd === 'foreColor' ? '#0E1F45' : '#fff3b0'}
              onMouseDown={() => { const s = document.getSelection(); ref.current._range = s.rangeCount ? s.getRangeAt(0) : null }}
              onChange={(e) => {
                const r = ref.current?._range
                if (r) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(r) }
                run({ ...t, arg: e.target.value })
              }} />
          </label>
        ) : (
          <button key={i} type="button" title={t.title} style={t.style} disabled={src}
            className={(STATE_CMDS.includes(t.cmd) && active[t.cmd]) || (t.cmd === 'formatBlock' && active.block === t.arg) ? 'on' : ''}
            onMouseDown={(e) => { e.preventDefault(); run(t) }}>{t.label}</button>
        ))}
        <span className="rte-right">
          <button type="button" className="rte-srcbtn" onClick={() => setSrc((s) => !s)}>{src ? 'Görsel düzen' : '</> HTML'}</button>
          <button type="button" title={full ? 'Küçült (Esc)' : 'Tam ekran'} onClick={() => setFull((f) => !f)}>{full ? '🗗' : '⛶'}</button>
        </span>
      </div>
      {src ? (
        <textarea className="mono" rows={10} value={value || ''} onChange={(e) => { last.current = e.target.value; onChange(e.target.value) }} />
      ) : (
        <div ref={ref} className="rte-area prose-admin" contentEditable suppressContentEditableWarning style={{ minHeight }}
          onInput={emit} onKeyDown={onKey} onMouseUp={refresh} onKeyUp={refresh}
          onBlur={() => { const clean = sanitizeHtml(ref.current.innerHTML); if (clean !== ref.current.innerHTML) { ref.current.innerHTML = clean }; emit() }}
          onPaste={(e) => {
            e.preventDefault()
            const html = e.clipboardData.getData('text/html')
            const txt = e.clipboardData.getData('text/plain')
            document.execCommand('insertHTML', false, html ? sanitizeHtml(html) : txt.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>'))
            emit()
          }} />
      )}
      <div className="rte-foot">{count} kelime</div>
      {img && <MediaPicker multiple onClose={() => setImg(false)} onPick={(urls) => {
        setImg(false); ref.current.focus()
        document.execCommand('insertHTML', false, urls.map((u) => `<img src="${encodeURI(decodeURI(u)).replace(/"/g, '%22')}" alt="" loading="lazy">`).join('')); emit()
      }} />}
    </div>
  )
}

// Düz paragraf dizisi <-> HTML
export function paragraphsToHtml(arr) {
  return (arr || []).map((p) => `<p>${String(p).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</p>`).join('')
}
export function htmlToParagraphs(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html')
  const blocks = doc.body.firstChild.querySelectorAll('p,h2,h3,h4,li,blockquote')
  const out = [...blocks].map((b) => b.textContent.trim()).filter(Boolean)
  return out.length ? out : [doc.body.textContent.trim()].filter(Boolean)
}
export function stripHtml(html) {
  return new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim()
}
