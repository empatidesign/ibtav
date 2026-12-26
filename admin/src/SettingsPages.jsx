// Ayarlar: site_settings tablosundaki key-value objeler, sekmeli formlar.
// PUT /settings/:key tam obje bekler. Bu yüzden yüklenen ham obje saklanır ve
// formda olmayan anahtarlar (ör. site.videos) kayıtta korunur.
import { useEffect, useState } from 'react'
import { api } from './api.js'
import { FormGrid, ErrorBox, SuccessBox, Spinner, useFlash } from './components.jsx'

function TabbedSettings({ settingKey, title, description, tabs, toForm, toApi }) {
  const [raw, setRaw] = useState(null)
  const [values, setValues] = useState(null)
  const [tab, setTab] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [flash, setFlash] = useFlash()

  useEffect(() => {
    let active = true
    api.get(`/settings/${settingKey}`).catch((e) => { if (e.status === 404) return {}; throw e })
      .then((d) => { if (active) { setRaw(d || {}); setValues(toForm(d || {})) } })
      .catch((e) => active && setError(e.message))
    return () => { active = false }
  }, [settingKey])

  async function save(e) {
    e.preventDefault()
    const missing = tabs.flatMap((t) => t.fields).filter((f) => f.required && !String(values[f.key] ?? '').trim())
    if (missing.length) { setError(`Zorunlu alan: ${missing.map((f) => f.label).join(', ')}`); return }
    setSaving(true); setError(null)
    try {
      const body = { ...raw, ...toApi(values) }
      await api.put(`/settings/${settingKey}`, body)
      setRaw(body)
      setFlash({ type: 'success', text: 'Kaydedildi.' })
    } catch (e2) { setError(e2.message) } finally { setSaving(false) }
  }

  return (
    <div className="card">
      <div className="toolbar"><h2>{title}</h2></div>
      {description && <p className="small-muted" style={{ marginTop: -8, marginBottom: 14 }}>{description}</p>}
      {flash && (flash.type === 'error' ? <ErrorBox message={flash.text} /> : <SuccessBox message={flash.text} />)}
      <ErrorBox message={error} />
      {!values ? <Spinner /> : (
        <form onSubmit={save}>
          <div className="tabs" role="tablist">
            {tabs.map((t, i) => <button type="button" role="tab" aria-selected={tab === i} key={t.label} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{t.label}</button>)}
          </div>
          <FormGrid fields={tabs[tab].fields} values={values} setValues={setValues} />
          <div className="modal-footer" style={{ border: 'none', paddingTop: 10 }}>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
          </div>
        </form>
      )}
    </div>
  )
}

const PALETTE = { lapis: '#6B0F1A', lapis2: '#861826', lapisDeep: '#4A0A12', gold: '#C79A3E', goldSoft: '#E3C98C', cream: '#FCF2E5', ink: '#2A1530' }
const PALETTE_LABEL = { lapis: 'Ana renk', lapis2: 'Ana renk (açık)', lapisDeep: 'Ana renk (koyu)', gold: 'Vurgu (altın)', goldSoft: 'Vurgu (açık)', cream: 'Zemin (krem)', ink: 'Metin rengi' }
const SOCIALS = ['instagram', 'youtube', 'x', 'facebook', 'linkedin', 'tiktok', 'web']
const SOCIAL_LABEL = { instagram: 'Instagram', youtube: 'YouTube', x: 'X', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', web: 'Web' }
const fixUrl = (u) => { const t = String(u || '').trim(); return !t || t === '#' ? '#' : /^https?:\/\//i.test(t) ? t : `https://${t}` }
// Sayfalar modülünde kaydı olmayan sabit sayfaların kırmızı bölüm görselleri (site.heroes)
const HEROES = { haberler: 'Haberler', etkinlikler: 'Etkinlikler', galeri: 'Galeri', belgeler: 'Belgeler', kurullar: 'Kurullar', iletisim: 'İletişim', bagis: 'Bağış', kvkk: 'KVKK' }

// Sitedeki sabit metinlerin admin karşılıkları (site_settings.site içinde düz alan olarak saklanır).
const TEXT_KEYS = [
  ['brandKicker', 'Logo yanındaki üst satır', 'text', 'Örn: Prof. Dr. Fuat Sezgin'],
  ['newsLead', 'Haberler sayfası giriş metni', 'text'],
  ['contactTopics', 'İletişim formu konuları', 'text', 'Virgülle ayırın'],
  ['scholarshipRulesUrl', 'Burs yönetmeliği bağlantısı', 'text', 'Medya sayfasına PDF yükleyip yolunu yapıştırın'],
  ['donateLead', 'Bağış sayfası giriş metni', 'text'],
  ['donateText', 'Bağışınız nereye gider? metni', 'textarea'],
  ['bankName', 'Banka / şube', 'text'],
  ['ibanTl', 'IBAN (TL)', 'text'],
  ['ibanUsd', 'IBAN (USD)', 'text'],
  ['ibanEur', 'IBAN (EUR)', 'text'],
  ['donateAmounts', 'Online bağış tutarları (₺)', 'text', 'Virgülle: 250,500,1000,2500'],
  ['donateUrl', 'Online ödeme sayfası adresi', 'text', 'Boşsa online bağış formu gizlenir'],
  ['kvkkText', 'KVKK aydınlatma metni', 'textarea', 'Paragrafları boş satırla ayırın'],
]

export function SiteSettingsPage() {
  return (
    <TabbedSettings
      settingKey="site"
      title="Genel Ayarlar"
      description="Kurum kimliği, iletişim bilgileri ve sosyal medya. Değişiklikler public API üzerinden tüm sitede kullanılır."
      toForm={(d) => {
        const soc = Object.fromEntries((d.social || []).map((s) => [String(s.label).toLowerCase(), s.href === '#' ? '' : s.href]))
        return {
          name: d.name || '', short: d.short || '', tagline: d.tagline || '', logo: d.logo || '', favicon: d.favicon || '', adminLoginImage: d.adminLoginImage || '',
          name_en: d.names?.en || '', name_de: d.names?.de || '', name_ar: d.names?.ar || '',
          footerText: d.footerText || '', footerBrandTop: d.footerBrandTop ?? 'Prof. Dr. Fuat Sezgin', copyright: d.copyright || '',
          phone: d.phone || '', phone2: d.phone2 || '', whatsapp: d.whatsapp || '', email: d.email || '', email2: d.email2 || '',
          address: d.address || '', hours: d.hours || '', mapEmbedUrl: d.mapEmbedUrl || '', mapLink: d.mapLink || '',
          contactIntro: d.contactIntro || '',
          l_width: d.layout?.pageWidth || 1320, l_pad: d.layout?.navPad ?? 12,
          ...Object.fromEntries(['tr', 'en', 'de', 'ar'].map((l) => [`l_font_${l}`, d.layout?.navFont?.[l] || 16])),
          ...Object.fromEntries(Object.entries(PALETTE).map(([k, def]) => [`c_${k}`, d.colors?.[k] || def])),
          ...Object.fromEntries(TEXT_KEYS.map(([k]) => [k, d[k] || ''])),
          ...Object.fromEntries(SOCIALS.map((k) => [`soc_${k}`, soc[k] || ''])),
          ...Object.fromEntries(Object.keys(HEROES).map((k) => [`hero_${k}`, d.heroes?.[k] || ''])),
          v_sezgin: d.videos?.sezgin || '', v_kutuphane: d.videos?.kutuphane || '', v_muze360: d.videos?.muze360 || '',
        }
      }}
      toApi={(v) => (setTimeout(() => window.dispatchEvent(new Event('brand-changed')), 1500), {
        name: v.name, short: v.short, tagline: v.tagline, logo: v.logo, favicon: v.favicon, adminLoginImage: v.adminLoginImage,
        names: { en: v.name_en, de: v.name_de, ar: v.name_ar },
        footerText: v.footerText, footerBrandTop: v.footerBrandTop, copyright: v.copyright,
        phone: v.phone, phone2: v.phone2, whatsapp: v.whatsapp, email: v.email, email2: v.email2,
        address: v.address, hours: v.hours, mapEmbedUrl: v.mapEmbedUrl, mapLink: v.mapLink, contactIntro: v.contactIntro,
        ...Object.fromEntries(TEXT_KEYS.map(([k]) => [k, v[k]])),
        social: SOCIALS.map((k) => ({ label: SOCIAL_LABEL[k], href: fixUrl(v[`soc_${k}`]) }))
          .filter((s) => s.href !== '#' || ['instagram', 'youtube', 'x'].includes(s.label.toLowerCase())),
        heroes: Object.fromEntries(Object.keys(HEROES).map((k) => [k, v[`hero_${k}`] || ''])),
        videos: { sezgin: v.v_sezgin, kutuphane: v.v_kutuphane, muze360: v.v_muze360 },
        colors: Object.fromEntries(Object.keys(PALETTE).map((k) => [k, v[`c_${k}`]])),
        layout: { pageWidth: v.l_width, navPad: v.l_pad, navFont: Object.fromEntries(['tr', 'en', 'de', 'ar'].map((l) => [l, v[`l_font_${l}`]])) },
      })}
      tabs={[
        { label: 'Genel', fields: [
          { key: 'name', label: 'Kurum adı (TR)', required: true, full: true },
          { key: 'short', label: 'Kısa ad' },
          { key: 'tagline', label: 'Slogan' },
          { key: 'name_en', label: 'Kurum adı (EN)' },
          { key: 'name_de', label: 'Kurum adı (DE)' },
          { key: 'name_ar', label: 'Kurum adı (AR)' },
          { key: '_brand', type: 'section', label: 'Marka' },
          { key: 'logo', label: 'Logo', type: 'image', aspect: 1, hint: 'Üst menü, alt bilgi, admin girişi ve arama motoru kurum kartında kullanılır. Kare, şeffaf PNG/WebP önerilir (en az 512×512). Boşsa varsayılan vakıf logosu görünür.' },
          { key: 'favicon', label: 'Favicon (sekme ikonu)', type: 'image', aspect: 1, hint: 'Tarayıcı sekmesindeki küçük ikon. Kare PNG (en az 64×64). Boşsa varsayılan logo ikonu kullanılır.' },
          { key: 'adminLoginImage', label: 'Yönetim paneli giriş görseli', type: 'image', hint: 'Admin giriş ekranının sol tam boy alanı. Boşsa kurumsal bordo zemin kullanılır.' },
          { key: '_palette', type: 'section', label: 'Renk paleti' },
          ...Object.keys(PALETTE).map((k) => ({ key: `c_${k}`, label: PALETTE_LABEL[k], type: 'color' })),
          { key: '_layout', type: 'section', label: 'Sayfa ve menü ölçüleri (px)' },
          { key: 'l_width', label: 'Sayfa genişliği (px)', type: 'number', help: 'İçerik alanının en fazla genişliği, örn. 1320' },
          { key: 'l_pad', label: 'Menü öğe aralığı (px)', type: 'number', help: 'Her menü linkinin sağ/sol boşluğu' },
          ...['tr', 'en', 'de', 'ar'].map((l) => ({ key: `l_font_${l}`, label: `Menü yazı boyutu ${l.toUpperCase()} (px)`, type: 'number' })),
          { key: 'footerBrandTop', label: 'Alt bilgi logo yanı üst satır', help: 'Logonun yanında vakıf adının üstünde görünür' },
          { key: 'footerText', label: 'Alt bilgi metni', type: 'textarea', full: true, rows: 2 },
          { key: 'copyright', label: 'Telif satırı', full: true, placeholder: '© 2026 İBTAV. Tüm hakları saklıdır.' },
          { key: '_vid', type: 'section', label: 'Videolar (YouTube embed)' },
          { key: 'v_sezgin', label: 'Fuat Sezgin listesi' },
          { key: 'v_kutuphane', label: 'Kütüphane listesi' },
          { key: 'v_muze360', label: 'Müze 360°', full: true },
        ] },
        { label: 'İletişim', fields: [
          { key: 'phone', label: 'Telefon' },
          { key: 'phone2', label: 'Telefon 2' },
          { key: 'whatsapp', label: 'WhatsApp', placeholder: '+90 5xx…' },
          { key: 'email', label: 'E-posta', type: 'email' },
          { key: 'email2', label: 'E-posta 2', type: 'email' },
          { key: 'hours', label: 'Ziyaret saatleri' },
          { key: 'address', label: 'Adres', type: 'textarea', full: true, rows: 2 },
          { key: 'mapEmbedUrl', label: 'Harita embed URL', full: true, hint: 'Google Maps → Paylaş → Harita yerleştir bağlantısı' },
          { key: 'mapLink', label: 'Yol tarifi bağlantısı', full: true },
          { key: 'contactIntro', label: 'İletişim sayfası giriş metni', type: 'textarea', full: true, rows: 3 },
        ] },
        { label: 'Sosyal medya', fields: SOCIALS.map((k) => ({ key: `soc_${k}`, label: k === 'web' ? 'Web sitesi' : k === 'x' ? 'X (Twitter)' : SOCIAL_LABEL[k], placeholder: 'https://…', hint: 'Boş bırakılırsa simge sitede görünmez' })) },
        { label: 'Kapak görselleri', fields: Object.entries(HEROES).map(([k, label]) => ({ key: `hero_${k}`, label: `${label} sayfası`, type: 'image', aspect: 16 / 5, hint: 'Başlığın yazdığı kırmızı bölümün arkasında görünür. Diğer sayfalarınki Sayfalar > Kapak görseli alanındadır.' })) },
        { label: 'Sayfa metinleri', fields: TEXT_KEYS.map(([key, label, type, hint]) => ({ key, label, type, hint, full: true, rows: type === 'textarea' ? 4 : undefined })) },
      ]}
    />
  )
}

export function MailSettingsPage() {
  const [testMsg, setTestMsg] = useState(null)
  const [testErr, setTestErr] = useState(null)
  async function test() {
    setTestMsg(null); setTestErr(null)
    try { const r = await api.post('/settings/mail/test', {}); setTestMsg(`Test e-postası gönderildi: ${r.to}`) } catch (e) { setTestErr(e.message) }
  }
  return (
    <>
      <TabbedSettings
        settingKey="mail"
        title="E-posta (SMTP) Ayarları"
        description="Şifremi unuttum ve sistem e-postaları bu sunucu üzerinden gönderilir. Şifre güvenli saklanır ve tekrar gösterilmez; değiştirmek istemiyorsanız boş bırakın."
        toForm={(d) => ({
          host: d.host || '', port: d.port || 587, secure: !!d.secure, user: d.user || '', pass: '',
          from: d.from || '', fromName: d.fromName || 'İBTAV', adminUrl: d.adminUrl || '',
          _hasPass: d.hasPass,
        })}
        toApi={(v) => ({ host: v.host.trim(), port: Number(v.port) || 587, secure: !!v.secure, user: v.user.trim(), pass: v.pass, from: v.from.trim(), fromName: v.fromName, adminUrl: v.adminUrl.trim() })}
        tabs={[{ label: 'SMTP', fields: [
          { key: 'host', label: 'SMTP sunucusu', placeholder: 'smtp.gmail.com', required: true },
          { key: 'port', label: 'Port', type: 'number', hint: '587 (STARTTLS) veya 465 (SSL)' },
          { key: 'secure', label: 'SSL/TLS (465 portu için işaretleyin)', type: 'checkbox' },
          { key: 'user', label: 'Kullanıcı adı' },
          { key: 'pass', label: 'Şifre', type: 'password', hint: 'Kayıtlı şifreyi korumak için boş bırakın.' },
          { key: 'from', label: 'Gönderen e-posta', type: 'email', required: true },
          { key: 'fromName', label: 'Gönderen adı' },
          { key: 'adminUrl', label: 'Yönetim paneli adresi', placeholder: 'https://ibtav.org/ibtavyonetim', full: true, required: true, hint: 'Şifre sıfırlama bağlantıları bu adrese yönlenir.' },
        ] }]}
      />
      <div className="card" style={{ marginTop: 16 }}>
        <ErrorBox message={testErr} />
        {testMsg && <SuccessBox message={testMsg} />}
        <button type="button" className="btn" onClick={test}>Kendime test e-postası gönder</button>
      </div>
    </>
  )
}

export function I18nSettingsPage() {
  return (
    <TabbedSettings
      settingKey="i18n"
      title="Otomatik Çeviri"
      description="Açıkken Türkçe içerik kaydedildiğinde EN/AR/DE çevirileri arka planda oluşturulur. Elle düzenlenen çeviriler asla ezilmez."
      toForm={(d) => ({ autoTranslate: d.autoTranslate !== false })}
      toApi={(v) => ({ autoTranslate: !!v.autoTranslate })}
      tabs={[{ label: 'Genel', fields: [{ key: 'autoTranslate', label: 'Otomatik çeviri açık', type: 'checkbox' }] }]}
    />
  )
}

export function SeoSettingsPage() {
  return (
    <TabbedSettings
      settingKey="seo"
      title="SEO ve AI-Bot (GEO) Ayarları"
      description="Varsayılan meta etiketleri, sosyal paylaşım, analitik ve robots/llms.txt. Sayfa bazında SEO alanları bunları geçersiz kılar."
      toForm={(d) => ({
        defaultTitle: d.defaultTitle || '', titleTemplate: d.titleTemplate || '%s | İBTAV', defaultDescription: d.defaultDescription || '',
        defaultKeywords: d.defaultKeywords || '', siteUrl: d.siteUrl || '', themeColor: d.themeColor || '#6B0F1A',
        ogImage: d.ogImage || '', twitterHandle: d.twitterHandle || '', ogLocale: d.ogLocale || 'tr_TR',
        gaId: d.gaId || '', gtmId: d.gtmId || '', googleVerification: d.googleVerification || '', bingVerification: d.bingVerification || '', yandexVerification: d.yandexVerification || '',
        orgType: d.orgType || 'NGO', foundingDate: d.foundingDate || '', founder: d.founder || '',
        headScripts: d.headScripts || '',
        aiBotPolicy: d.aiBotPolicy || 'allow_all', robotsTxt: d.robotsTxt || '', llmsTxt: d.llmsTxt || '', noindexSite: !!d.noindexSite,
      })}
      toApi={(v) => ({ ...v, noindexSite: !!v.noindexSite })}
      tabs={[
        { label: 'Meta', fields: [
          { key: 'siteUrl', label: 'Site adresi', placeholder: 'https://ibtav.org', hint: 'Canonical ve sitemap için' },
          { key: 'titleTemplate', label: 'Başlık şablonu', hint: '%s = sayfa başlığı' },
          { key: 'defaultTitle', label: 'Varsayılan başlık', type: 'counter', max: 60, full: true },
          { key: 'defaultDescription', label: 'Varsayılan meta açıklama', type: 'counter', max: 160, multiline: true, full: true },
          { key: 'defaultKeywords', label: 'Anahtar kelimeler', full: true, hint: 'Virgülle ayırın' },
          { key: 'themeColor', label: 'Tema rengi (hex)' },
        ] },
        { label: 'Sosyal paylaşım', fields: [
          { key: 'ogImage', label: 'Varsayılan paylaşım görseli (1200×630)', type: 'image', aspect: 1.91, full: true },
          { key: 'ogLocale', label: 'OG dil', placeholder: 'tr_TR' },
          { key: 'twitterHandle', label: 'X kullanıcı adı', placeholder: '@ibtav' },
        ] },
        { label: 'Analitik', fields: [
          { key: 'gaId', label: 'Google Analytics 4 ölçüm kimliği', placeholder: 'G-XXXXXXX' },
          { key: 'gtmId', label: 'Google Tag Manager', placeholder: 'GTM-XXXXXX' },
          { key: 'googleVerification', label: 'Google Search Console doğrulama' },
          { key: 'bingVerification', label: 'Bing doğrulama' },
          { key: 'yandexVerification', label: 'Yandex doğrulama' },
          { key: 'headScripts', label: 'Ek <head> kodu', type: 'textarea', full: true, rows: 4, hint: 'Yalnızca güvendiğiniz kodları ekleyin' },
        ] },
        { label: 'Kurum (schema.org)', fields: [
          { key: 'orgType', label: 'Kurum türü', type: 'select', options: [
            { value: 'NGO', label: 'Vakıf / STK (NGO)' }, { value: 'Organization', label: 'Kurum (Organization)' },
            { value: 'ResearchOrganization', label: 'Araştırma kurumu' }, { value: 'Museum', label: 'Müze' },
          ] },
          { key: 'foundingDate', label: 'Kuruluş tarihi', placeholder: '2010 veya 2010-05-12' },
          { key: 'founder', label: 'Kurucu', placeholder: 'Prof. Dr. Fuat Sezgin', full: true, hint: 'Google ve AI aramalarında kurum bilgi kartı (JSON-LD) için. Adres, telefon, logo ve sosyal hesaplar Site ayarlarından alınır.' },
        ] },
        { label: 'Robots / AI', fields: [
          { key: 'noindexSite', label: 'Arama motorlarında görünürlük', type: 'checkbox', full: true, danger: true,
            onText: 'Site gizli (Google indekslemiyor)', offText: 'Site yayında (indeksleniyor)', hint: 'Yalnızca bakım/test sırasında açın' },
          { key: 'aiBotPolicy', label: 'AI-bot politikası', type: 'select', options: [
            { value: 'allow_all', label: 'Tümüne izin ver' },
            { value: 'block_training', label: 'AI eğitim botlarını engelle, AI aramaya izin ver (önerilen)' },
            { value: 'block_all', label: 'Tüm bilinen AI botlarını engelle' },
          ] },
          { key: 'robotsTxt', label: 'robots.txt (özel)', type: 'textarea', full: true, rows: 5, hint: 'Önerilen: boş bırakın, yukarıdaki politikaya göre otomatik üretilir. Sitemap satırı her zaman eklenir. Önizleme: /robots.txt' },
          { key: 'llmsTxt', label: 'llms.txt giriş metni (AI/GEO)', type: 'textarea', full: true, rows: 6, hint: 'ChatGPT, Claude, Perplexity gibi AI arama motorları için kurum özeti. Altına sayfa ve haber listesi otomatik eklenir (/llms.txt, /llms-full.txt)' },
        ] },
      ]}
    />
  )
}

// Arayüz metinleri (buton, başlık, form etiketleri): dil başına çeviri sözlüğü, site_settings.ui_i18n.
// Boş bırakılan satırı otomatik çeviri doldurur; dolu satıra otomatik çeviri dokunmaz.
const UI_LANGS = [['tr', 'Türkçe (özel)'], ['en', 'English'], ['ar', 'العربية'], ['de', 'Deutsch']]
export function UiStringsPage() {
  const [strings, setStrings] = useState(null)
  const [dict, setDict] = useState({})
  const [lang, setLang] = useState('en')
  const [q, setQ] = useState('')
  const [onlyEmpty, setOnlyEmpty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [flash, setFlash] = useFlash()

  useEffect(() => {
    api.get('/settings/ui-strings').then((d) => { setStrings(d.strings); setDict(d.dict || {}) }).catch((e) => setError(e.message))
  }, [])

  const cur = dict[lang] || {}
  const set = (s, v) => setDict((d) => ({ ...d, [lang]: { ...(d[lang] || {}), [s]: v } }))
  const list = (strings || []).filter((s) => (!q || (s + ' ' + (cur[s] || '')).toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'))) && (!onlyEmpty || !cur[s]))
  const done = (strings || []).filter((s) => cur[s]).length

  async function save() {
    setSaving(true); setError(null)
    try {
      const body = {}
      for (const [l] of UI_LANGS) body[l] = Object.fromEntries(Object.entries(dict[l] || {}).map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v))
      await api.put('/settings/ui_i18n', body)
      setDict(body)
      setFlash({ type: 'success', text: 'Kaydedildi. Sitede 1 dakika içinde görünür.' })
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }

  return (
    <div className="card">
      <div className="toolbar"><h2>Arayüz Çevirileri</h2></div>
      <p className="small-muted" style={{ marginTop: -8, marginBottom: 14 }}>Sitedeki buton, başlık ve form metinlerinin dil karşılıkları. Boş bırakılan satırlar otomatik çevrilir, elle yazdığınız çeviri korunur.</p>
      {flash && <SuccessBox message={flash.text} />}
      <ErrorBox message={error} />
      {!strings ? <Spinner /> : (
        <>
          <div className="tabs" role="tablist">
            {UI_LANGS.map(([c, l]) => <button type="button" role="tab" key={c} aria-selected={lang === c} className={lang === c ? 'on' : ''} onClick={() => setLang(c)}>{l}</button>)}
          </div>
          <div className="toolbar" style={{ gap: 12, flexWrap: 'wrap' }}>
            <input type="search" placeholder="Metin ara…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 280 }} />
            <label className="small-muted"><input type="checkbox" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} /> Sadece çevrilmemişler</label>
            <span className="small-muted">{done}/{strings.length} çevrildi</span>
          </div>
          <table className="data-table">
            <thead><tr><th style={{ width: '45%' }}>Türkçe</th><th>{UI_LANGS.find(([c]) => c === lang)[1]}</th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s}>
                  <td>{s}</td>
                  <td><input value={cur[s] || ''} dir={lang === 'ar' ? 'rtl' : 'ltr'} onChange={(e) => set(s, e.target.value)} placeholder={lang === "tr" ? "Boşsa varsayılan metin" : "Otomatik çevrilecek"} style={{ width: '100%' }} aria-label={`${s} çevirisi`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="modal-footer" style={{ border: 'none', paddingTop: 10 }}>
            <button type="button" className="btn primary" disabled={saving} onClick={save}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
          </div>
        </>
      )}
    </div>
  )
}
