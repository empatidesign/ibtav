// Paylaşılan küçük UI parçaları: Badge, Modal, form alan tipleri.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ImageInput, GalleryInput, RichText } from './editors.jsx'
import { api } from './api.js'

// PDF yükleme alanı: field.uploadPath'e gönderir, dönen url'i yazar; field.sizeKey varsa boyutu da kaydeder.
function FileField({ field, value, onChange, setValues }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function pick(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 25 * 1024 * 1024) return setErr('Dosya 25 MB\'tan büyük olamaz')
    setBusy(true); setErr('')
    try {
      const fd = new FormData(); fd.append('file', f)
      const r = await api.upload(field.uploadPath, fd)
      onChange(r.url)
      if (field.sizeKey) setValues((p) => ({ ...p, [field.sizeKey]: r.size }))
    } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <div className="field full">
      <label htmlFor={`f_${field.key}`}>{field.label}{field.required && ' *'}</label>
      <div className="file-field">
        <input id={`f_${field.key}`} type="text" value={value || ''} placeholder="https://… veya PDF yükleyin" onChange={(e) => onChange(e.target.value)} />
        <label className="btn">{busy ? 'Yükleniyor…' : 'PDF seç'}
          <input type="file" accept={field.accept || 'application/pdf'} hidden disabled={busy} onChange={pick} />
        </label>
        {value && <a className="btn" href={value} target="_blank" rel="noreferrer">Aç</a>}
      </div>
      {err && <div className="hint" style={{ color: 'var(--danger, #b42318)' }}>{err}</div>}
      {field.hint && <div className="hint">{field.hint}</div>}
    </div>
  )
}

// Site genelinde desteklenen diller. 'tr' taban dil — translations_json'a yazılmaz, doğrudan ana alanlara yazılır.
export const LANGS = [
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'de', label: 'Deutsch' },
]

export function Badge({ value }) {
  if (value === undefined || value === null || value === '') return null
  const text = typeof value === 'boolean' ? (value ? 'aktif' : 'pasif') : String(value)
  const cls = text.toLowerCase().replace(/[^a-z]/g, '')
  return <span className={`badge ${cls}`}>{text}</span>
}

export function Modal({ title, onClose, children, width, className = '' }) {
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal-box ${className}`} style={width ? { width } : undefined}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>,
    document.body,
  )
}

// value <-> array of lines dönüşümü (body_json, gallery_json gibi string dizileri için)
export function linesToArray(text) {
  return String(text || '').split('\n').map((s) => s.trim()).filter(Boolean)
}
export function arrayToLines(arr) {
  return Array.isArray(arr) ? arr.join('\n') : ''
}

/**
 * Şema tabanlı tek bir form alanı render eder.
 * field: { key, label, type, required, options, optionsFrom, hint, placeholder }
 * type: text | textarea | number | date | select | checkbox | lines | json | password
 */
export function FormField({ field, value, onChange, dynamicOptions, values, setValues }) {
  const { key, label, type = 'text', required, hint, placeholder } = field
  const common = { id: `f_${key}` }

  if (type === 'section') {
    return <div className="form-section full"><h4>{label}</h4>{hint && <div className="hint">{hint}</div>}</div>
  }
  if (type === 'file') {
    return <FileField field={field} value={value} onChange={onChange} setValues={setValues} />
  }
  if (type === 'image' || type === 'gallery' || type === 'richtext') {
    return (
      <div className={`field ${field.full || type !== 'image' ? 'full' : ''}`}>
        <label>{label}{required && ' *'}</label>
        {type === 'image' && <ImageInput value={value} onChange={onChange} aspect={field.aspect} />}
        {type === 'gallery' && <GalleryInput value={value} onChange={onChange}
          cover={field.coverKey ? values?.[field.coverKey] : undefined}
          onCover={field.coverKey ? (url) => setValues((p) => ({ ...p, [field.coverKey]: url })) : undefined} />}
        {type === 'richtext' && <RichText value={value} onChange={onChange} compact={field.compact} minHeight={field.minHeight || (field.compact ? 80 : 240)} />}
        {hint && <div className="hint">{hint}</div>}
      </div>
    )
  }
  if (type === 'counter') {
    const n = String(value || '').length
    const max = field.max || 160
    return (
      <div className={`field ${field.full ? 'full' : ''}`}>
        <label htmlFor={common.id}>{label}</label>
        {field.multiline
          ? <textarea {...common} rows={field.rows || 2} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
          : <input {...common} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
        <div className={`hint ${n > max ? 'over-limit' : ''}`}>{n}/{max} karakter{hint ? ` · ${hint}` : ''}</div>
      </div>
    )
  }

  if (type === 'checkbox') {
    return (
      <div className={`field ${field.full ? 'full' : ''}`}>
        <label htmlFor={common.id}>{label}</label>
        <label className="switch-row" style={{ fontWeight: 400 }}>
          <input {...common} type="checkbox" role="switch" className="toggle" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {/* field.onText/offText: alan anlamına uygun durum yazısı; field.danger: açıkken kırmızı (riskli ayar) */}
          <span className={`switch-state ${!!value !== !!field.danger ? 'on' : 'off'}`}>{value ? (field.onText || 'Aktif') : (field.offText || 'Pasif')}</span>
          {hint && <span className="small-muted">{hint}</span>}
        </label>
      </div>
    )
  }

  if (type === 'select') {
    return <SelectField field={field} common={common} value={value} onChange={onChange} dynamicOptions={dynamicOptions} />
  }

  if (type === 'textarea' || type === 'lines' || type === 'json') {
    let textValue = value
    if (type === 'lines') textValue = arrayToLines(value)
    if (type === 'json') textValue = typeof value === 'string' ? value : JSON.stringify(value ?? (field.jsonArray ? [] : {}), null, 2)
    return (
      <div className={`field ${field.full ? 'full' : ''}`}>
        <label htmlFor={common.id}>{label}{required && ' *'}</label>
        <textarea {...common} className={type === 'json' ? 'mono' : ''} rows={field.rows || (type === 'json' ? 8 : 4)}
          placeholder={placeholder} value={textValue ?? ''}
          onChange={(e) => {
            const v = e.target.value
            if (type === 'lines') onChange(linesToArray(v))
            else onChange(v) // json: ham metin olarak tutulur, submit anında parse edilir
          }} />
        {hint && <div className="hint">{hint}</div>}
      </div>
    )
  }

  return (
    <div className={`field ${field.full ? 'full' : ''}`}>
      <label htmlFor={common.id}>{label}{required && ' *'}</label>
      <input {...common} type={type} placeholder={placeholder} value={type === 'datetime-local' ? String(value ?? '').slice(0, 16) : (value ?? '')}
        onChange={(e) => onChange(type === 'number' ? e.target.valueAsNumber || 0 : e.target.value)} />
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}

// Select + opsiyonel "+ Yeni" (field.quickAdd: async name => {value,label}) ile formdan çıkmadan kayıt ekleme.
function SelectField({ field, common, value, onChange, dynamicOptions }) {
  const { label, required, hint } = field
  const [extra, setExtra] = useState([])
  const [adding, setAdding] = useState(null)
  const [err, setErr] = useState('')
  const opts = [...(field.optionsFrom ? (dynamicOptions?.[field.optionsFrom] || []) : (field.options || [])), ...extra]
  const save = async () => {
    const name = adding.trim()
    if (!name) return
    try {
      const o = await field.quickAdd(name)
      setExtra((x) => [...x, o]); onChange(o.value); setAdding(null); setErr('')
    } catch (e) { setErr(e.message) }
  }
  {
    return (
      <div className={`field ${field.full ? 'full' : ''}`}>
        <label htmlFor={common.id}>{label}{required && ' *'}</label>
        <div className="select-row">
          <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
            <option value="">— seçin —</option>
            {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {field.quickAdd && adding === null && <button type="button" className="btn compact" onClick={() => setAdding('')}><Icon name="plus" /> Yeni</button>}
        </div>
        {adding !== null && (
          <div className="select-row" style={{ marginTop: 6 }}>
            <input autoFocus value={adding} placeholder="Yeni kategori adı" onChange={(e) => setAdding(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } if (e.key === 'Escape') setAdding(null) }} />
            <button type="button" className="btn primary compact" onClick={save}>Ekle</button>
            <button type="button" className="btn compact" onClick={() => { setAdding(null); setErr('') }}>Vazgeç</button>
          </div>
        )}
        {err && <div className="hint" style={{ color: '#c0264b' }}>{err}</div>}
        {hint && <div className="hint">{hint}</div>}
      </div>
    )
  }
}

// Basit satır içi SVG ikonlar (harici kütüphane yok)
const ICONS = {
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
}
export function Icon({ name, size = 15 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-2px' }}><path d={ICONS[name]} /></svg>
}

export function FormGrid({ fields: allFields, values, setValues, dynamicOptions }) {
  const fields = allFields.filter((f) => !f.showIf || f.showIf(values))
  const translatable = fields.filter((f) => f.translatable)
  const [lang, setLang] = useState('tr')
  if (!translatable.length) {
    return (
      <div className="form-grid">
        {fields.map((f) => (
          <FormField key={f.key} field={f} value={values[f.key]} dynamicOptions={dynamicOptions} values={values} setValues={setValues}
            onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />
        ))}
      </div>
    )
  }
  const isTr = lang === 'tr'
  const visible = isTr ? fields : translatable
  return (
    <div>
      <div className="lang-tabs">
        {LANGS.map((l) => (
          <button type="button" key={l.code} className={`lang-tab ${lang === l.code ? 'active' : ''}`} onClick={() => setLang(l.code)}>{l.label}</button>
        ))}
      </div>
      {!isTr && (
        <div style={{ margin: '0 0 12px' }}>
          <label className="switch-row">
            <input type="checkbox" role="switch" className="toggle" checked={values.translations_json?.[lang]?.hidden !== true}
              onChange={(e) => setValues((prev) => ({
                ...prev,
                translations_json: { ...(prev.translations_json || {}), [lang]: { ...(prev.translations_json?.[lang] || {}), hidden: !e.target.checked } },
              }))} />
            <span className={values.translations_json?.[lang]?.hidden ? 'switch-state off' : 'switch-state on'}>{values.translations_json?.[lang]?.hidden ? 'Pasif' : 'Aktif'}</span>
            <span>{LANGS.find((l) => l.code === lang)?.label} sitede yayın durumu</span>
          </label>
          <div className="hint">{values.translations_json?.[lang]?.hidden ? 'Bu dilde listelerde ve menüde görünmez, doğrudan adresi 404 döner.' : 'Boş bırakılan alanlar Türkçe içerikle gösterilir.'}</div>
        </div>
      )}
      <div className="form-grid">
        {visible.map((f) => {
          const raw = isTr ? values[f.key] : values.translations_json?.[lang]?.[f.key]
          // Çeviri sekmesinde boş JSON alanı "{}" göstermesin: boş kalır, TR içerik örnek olarak placeholder'da görünür
          const isJsonTr = !isTr && f.type === 'json'
          const value = isJsonTr && (raw == null || raw === '') ? '' : raw
          const fld = isJsonTr ? { ...f, placeholder: 'Boşsa Türkçe kullanılır. Çevirmek için TR JSON\'unu kopyalayıp sadece metinleri değiştirin:\n' + (typeof values[f.key] === 'string' ? values[f.key] : JSON.stringify(values[f.key] ?? {}, null, 2)), hint: 'Adres (to/url) ve görsel (img) değerlerini değiştirmeyin.' } : f
          const onChange = isTr
            ? (v) => setValues((prev) => ({ ...prev, [f.key]: v }))
            : (v) => setValues((prev) => ({
                ...prev,
                translations_json: { ...(prev.translations_json || {}), [lang]: { ...(prev.translations_json?.[lang] || {}), [f.key]: v } },
              }))
          return <FormField key={f.key} field={fld} value={value} dynamicOptions={dynamicOptions} values={values} setValues={setValues} onChange={onChange} />
        })}
      </div>
    </div>
  )
}

export function Spinner({ text }) {
  return <div className="loading-box">{text || 'Yükleniyor…'}</div>
}

export function ErrorBox({ message }) {
  if (!message) return null
  return <div className="alert error">{message}</div>
}

export function SuccessBox({ message }) {
  if (!message) return null
  return <div className="alert success">{message}</div>
}

export function useFlash() {
  const [msg, setMsg] = useState(null) // { type, text }
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 3500)
    return () => clearTimeout(t)
  }, [msg])
  return [msg, setMsg]
}
