import { Fragment, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useParams } from 'react-router-dom'
import { artifacts, heroSlides, home, museumCategories, nav, news, pages, popup, site } from './content'
import { Html, SocialLinks, stripTags, useSeo, Astrolabe, Figure, formatDate, HeroSlider, ImageGallery, SitePopup, NewsSlider, WorkSlider, BookSlider, bookSlug } from './components'

/* ---------- Ana sayfa ---------- */

// Ana sayfa bölümleri, sırası, görünürlüğü ve içerikleri admin > Ana Sayfa Bölümleri'nden (home_sections) gelir.
const HOME_SECTIONS = {
  hero: () => {
    const mobile = window.matchMedia('(max-width: 768px)').matches
    return <HeroSlider slides={heroSlides.filter((s) => !s.device || s.device === 'all' || s.device === (mobile ? 'mobile' : 'desktop'))} />
  },
  promo: ({ config, title }) => (
    <section className="wrap promo-cards" aria-label={title}>
      {(config.items || []).map((c) => <PromoCard key={c.title} {...c} />)}
    </section>
  ),
  banners: ({ config }) => (
    <section className="wrap banners">
      {(config.items || []).map((b) => b.latestNews && news[0] ? { ...b, img: b.img || news[0].img, text: b.text || news[0].title } : b)
        .filter((b) => b.img).map((b) => (
          <SmartLink key={b.to + b.text} to={b.to} className="banner">
            <img src={b.img} alt="" loading="lazy" />
            <span>{b.text}</span>
          </SmartLink>
        ))}
    </section>
  ),
  news: ({ title }) => (
    <div className="purple-zone">
      <section className="wrap cream-panel">
        <div className="section-head">
          <h2>{title}</h2>
          <Link to="/haberler" className="link">Tüm haberler</Link>
        </div>
        <NewsSlider items={news} />
      </section>
    </div>
  ),
  media: ({ config }) => (
    <div className="media-zone">
      <div className="wrap home-media">
        {config.video?.url && (
          <a className="video-link" href={config.video.url} target="_blank" rel="noopener noreferrer" aria-label={`${config.video.title || 'Video'} YouTube'da izle`}>
            <img src={config.video.img} alt={config.video.title || ''} loading="lazy" />
            <span className="video-play" aria-hidden="true" />
          </a>
        )}
        {(config.items || []).map((f) => (
          <SmartLink key={f.title} className={`feature-card ${f.wide ? 'feature-books' : ''}`} to={f.to}>
            <img src={f.img} alt="" loading="lazy" /><div className="feature-text"><h2>{f.title}</h2><p>{f.text}</p><span className="feature-btn">İncele →</span></div>
          </SmartLink>
        ))}
      </div>
    </div>
  ),
}

// http ile başlayan adresler yeni sekmede, diğerleri site içi link.
function SmartLink({ to = '/', children, ...rest }) {
  return /^https?:\/\//.test(to)
    ? <a href={to} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>
    : <Link to={to} {...rest}>{children}</Link>
}

export function Home() {
  useSeo({})
  const p = popup.current
  const top = home.filter((s) => s.key === 'promo' || s.key === 'banners')
  return (
    <div className="home-layout">
      <SitePopup popups={p} />
      {home.map((s, i) => {
        const R = HOME_SECTIONS[s.key]
        if (!R) return null
        // promo + banners eskisi gibi tek "home-discovery" kutusunda dursun
        if (top.includes(s)) return top[0] === s ? <div key="disc" className="home-discovery">{top.map((t) => <Fragment key={t.key}>{HOME_SECTIONS[t.key](t)}</Fragment>)}</div> : null
        return <Fragment key={s.key + i}>{R(s)}</Fragment>
      })}
    </div>
  )
}

function PromoCard({ to, title, img, note, tone }) {
  return (
    <Link to={to} className={`promo promo-${tone}`}>
      <h3>{title}</h3>
      <img src={img} alt="" loading="lazy" />
      <p>{note}</p>
    </Link>
  )
}

function VideoPanel({ title, src }) {
  return (
    <section className="video-panel">
      <h2>{title}</h2>
      <div className="video-frame">
        <iframe src={src} title={title} loading="lazy" allow="accelerometer; gyroscope; encrypted-media; picture-in-picture; xr-spatial-tracking" allowFullScreen />
      </div>
    </section>
  )
}

function PathItem({ to, title, text }) {
  return (
    <Link to={to} className="path">
      <h3>{title}</h3>
      <p>{text}</p>
    </Link>
  )
}

function ArtifactCard({ a }) {
  return (
    <article className="artifact">
      <Figure src={a.img} alt={a.title} ratio="1/1" />
      <h3>{a.title}</h3>
      <p className="meta">{a.cat}, {a.era}</p>
    </article>
  )
}

/* ---------- Kurumsal bölüm sayfaları ---------- */

const workImages = (w) => (w.images?.length ? w.images : w.img ? [w.img] : [])
const workText = (w) => (w.body?.length ? w.body : [w.text].filter(Boolean))

// Kapaklı eser listesinde "öne çıkan" seçilmemişse galerisi en zengin eser üstte büyük gösterilir, düz listeye düşmez.
const withFeatured = (page) => {
  if (page?.kind !== 'list' || page.featured || !page.data?.length || !page.data.every((d) => d.img)) return page
  const top = page.data.reduce((a, b) => (workImages(b).length > workImages(a).length ? b : a))
  return { ...page, featured: [top], data: page.data.filter((d) => d !== top) }
}

export function SectionPage() {
  const { group, slug } = useParams()
  const g = nav.find((n) => n.key === group)
  const page = withFeatured(pages[group]?.[slug])
  useSeo(page ? { title: page.seo?.title || page.title, description: page.seo?.description || page.lead, image: page.seo?.image, keywords: page.seo?.keywords, canonical: page.seo?.canonical, noindex: page.seo?.noindex } : { noindex: true })
  if (!g || !page) return <NotFound />

  return (
    <>
      <PageHero crumbs={page.featured ? [{ label: g.label, to: `/${group}/${g.items[0].slug}` }, page.title] : [g.label]} title={page.title} lead={page.lead} img={page.img || groupBanner(group)} />
      <div className={`wrap page-grid${page.featured ? ' wide' : ''}`}>
        {!page.featured && <aside className="side-nav" aria-label={`${g.label} sayfaları`}>
          <p className="side-title">{g.label}</p>
          <ul>
            {g.items.map((it) => (
              <li key={it.slug}><NavLink to={`/${group}/${it.slug}`}>{it.label}</NavLink></li>
            ))}
          </ul>
        </aside>}
        <div className="page-body">
          {page.gallery?.length > 0 && <WorkSlider key={`${group}/${slug}`} className="page-slider" images={page.gallery} alt={page.title} />}
          {page.html ? <Html className="prose" html={page.html} /> : page.body?.length > 0 && <div className="prose">{page.body.map((p, i) => <p key={i}>{p}</p>)}</div>}
          {page.featured?.map((f) => (
            <article className="work-feature" key={f.title}>
              <WorkSlider images={workImages(f)} alt={f.title} />
              <div className="work-feature-side">
                {f.meta && <p className="meta">{f.meta}</p>}
                <h3>{f.title}</h3>
                <div className="work-feature-clip">{workText(f).map((p, i) => <p key={i}>{p}</p>)}</div>
                <Link className="btn work-more" to={`/${group}/${slug}/${bookSlug(f.title)}`}>Detaylı bilgi →</Link>
              </div>
            </article>
          ))}
          <KindView page={page} base={`/${group}/${slug}`} />
        </div>
      </div>
    </>
  )
}

export function BookDetail() {
  const { group, slug, book } = useParams()
  const g = nav.find((n) => n.key === group)
  const page = pages[group]?.[slug]
  const all = [...(page?.featured || []), ...(page?.data || [])]
  const d = all.find((x) => bookSlug(x.title) === book)
  useSeo(d ? { title: d.title, description: d.text, image: d.img } : { noindex: true })
  if (!g || !d) return <NotFound />
  const others = all.filter((x) => x !== d)
  return (
    <>
      <PageHero crumbs={[{ label: g.label, to: `/${group}/${g.items[0].slug}` }, { label: page.title, to: `/${group}/${slug}` }, d.title]} title={d.title} lead={d.meta} img={page.img || groupBanner(group)} />
      <div className="wrap page-grid wide">
        <article className="work-feature">
          <WorkSlider key={book} images={workImages(d)} alt={d.title} />
          <div className="work-feature-text">
            {d.meta && <p className="meta">{d.meta}</p>}
            <h2>{d.title}</h2>
            {workText(d).map((t) => <p key={t}>{t}</p>)}
          </div>
        </article>
        {others.length > 0 && <><h2 className="book-others"><span>Diğer</span> {page.title.toLocaleLowerCase('tr')}</h2><BookSlider items={others} base={`/${group}/${slug}`} /></>}
      </div>
    </>
  )
}

function KindView({ page, base }) {
  const { kind, data } = page
  if (kind === 'timeline') return (
    <ol className="timeline">
      {data.map((t) => <li key={t.year}><span className="year">{t.year}</span><p>{t.text}</p></li>)}
    </ol>
  )
  if (kind === 'list' && page.featured) return data?.length > 0 && <><h2 className="book-others"><span>Diğer</span> {page.title.toLocaleLowerCase('tr')}</h2><BookSlider items={data} base={base} /></>
  if (kind === 'list') return (
    <ul className="entry-list">
      {data.map((d) => (
        <li key={d.title}>
          <h3>{d.title}</h3>
          {d.meta && <p className="meta">{d.meta}</p>}
          <p>{d.text}</p>
        </li>
      ))}
    </ul>
  )
  if (kind === 'people') return (
    <ul className="people">
      {data.map((role, i) => (
        <li key={i}>
          <Figure label="" ratio="1/1" className="avatar" />
          <p className="person-name">Ad Soyad</p>
          <p className="meta">{role}</p>
        </li>
      ))}
    </ul>
  )
  if (kind === 'gallery' && Array.isArray(data)) return <ImageGallery images={data.map((x) => x.src || x)} />
  if (kind === 'gallery') return (
    <div className="gallery">
      {Array.from({ length: data }, (_, i) => <Figure key={i} label="Arşiv" ratio={i % 3 ? '4/3' : '3/4'} />)}
    </div>
  )
  if (kind === 'videos') return (
    <div className="videos">
      {data.map((t, i) => (
        <article key={i} className="video">
          <div className="video-frame">{t.youtube
            ? <iframe src={`https://www.youtube-nocookie.com/embed/${t.youtube}`} title={t.title || 'Video'} loading="lazy" allowFullScreen style={{ width: '100%', height: '100%', border: 0 }} />
            : <span className="play" aria-hidden="true" />}</div>
          <h3>{t.title ?? t}</h3>
        </article>
      ))}
    </div>
  )
  if (kind === 'program') return (
    <>
      <dl className="facts">
        <div><dt>Süre</dt><dd>{data.sure}</dd></div>
        <div><dt>Öğretim dili</dt><dd>{data.dil}</dd></div>
        <div><dt>Kontenjan</dt><dd>{data.kontenjan}</dd></div>
      </dl>
      <p className="prose">Program içeriği, ders planı ve başvuru koşulları için enstitü sekreterliğiyle iletişime geçebilirsiniz.</p>
      <Link to="/iletisim" className="btn btn-lapis">Bilgi iste</Link>
    </>
  )
  if (kind === 'museum') return <MuseumGrid />
  if (kind === 'tour') return (
    <div className="tour">
      <Figure src="/img/tour.jpg" ratio="16/9" />
      <p>Sanal tur, müzenin tüm salonlarını 360° fotoğraflarla gezmenizi sağlar.</p>
      <button className="btn btn-gold" type="button">Turu tam ekran başlat</button>
    </div>
  )
  if (kind === 'scholarship') return <ScholarshipForm />
  return null
}

function MuseumGrid() {
  const params = new URLSearchParams(window.location.search)
  const [cat, setCat] = useState(params.get('bolum') || 'Tümü')
  const list = cat === 'Tümü' ? artifacts : artifacts.filter((a) => a.cat === cat)
  return (
    <>
      <div className="filters" role="group" aria-label="Bölüme göre süz">
        {['Tümü', ...museumCategories].map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <p className="meta">{list.length} eser gösteriliyor</p>
      {list.length ? (
        <div className="artifact-grid">{list.map((a) => <ArtifactCard key={a.id} a={a} />)}</div>
      ) : (
        <p className="empty">Bu bölümde henüz eser eklenmedi. Başka bir bölüm seçin.</p>
      )}
    </>
  )
}

/* ---------- Formlar ---------- */

// Form gönderimleri admin > Mesajlar'a düşer (contact_messages). Dosya alanları gönderilmez.
function useSubmit(source) {
  const [sent, setSent] = useState(false)
  const [t0] = useState(() => Date.now()) // bot koruması: formun ne kadar sürede doldurulduğu
  const submit = async (e) => {
    e.preventDefault()
    const fd = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => typeof v === 'string'))
    const extra = Object.entries(fd).filter(([k]) => !['name', 'email', 'topic', 'message', 'website'].includes(k)).map(([k, v]) => `${k}: ${v}`).join('\n')
    const r = await fetch('/api/contact-messages', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: fd.name, email: fd.email, topic: fd.topic || (source === 'burs' ? 'Burs başvurusu' : 'Genel'), message: [fd.message, extra].filter(Boolean).join('\n\n'), source, website: fd.website || '', t: Date.now() - t0 }) }).catch(() => null)
    if (r?.ok) setSent(true)
    else alert(r?.status === 429 ? 'Çok fazla deneme, lütfen sonra tekrar deneyin.' : 'Gönderilemedi, lütfen tekrar deneyin.')
  }
  return [sent, submit]
}

function ScholarshipForm() {
  const [sent, submit] = useSubmit('burs')
  if (sent) return <p className="notice">Başvurunuz alındı. Değerlendirme sonucu e-posta ile bildirilecek.</p>
  return (
    <form className="form" onSubmit={submit}>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <h2>Burs başvuru formu</h2>
      <p className="meta">Başvurmadan önce <a href={site.scholarshipRulesUrl || '/kvkk'} target="_blank" rel="noopener noreferrer">burs yönetmeliğini</a> okuyun.</p>
      <div className="form-row">
        <Field label="Ad soyad" name="name" required autoComplete="name" />
        <Field label="T.C. kimlik no" name="tc" required inputMode="numeric" pattern="[0-9]{11}" title="11 haneli kimlik numarası" />
      </div>
      <div className="form-row">
        <Field label="E-posta" name="email" type="email" required autoComplete="email" />
        <Field label="Telefon" name="phone" type="tel" required autoComplete="tel" />
      </div>
      <div className="form-row">
        <Field label="Üniversite" name="uni" required />
        <label className="field">Öğrenim düzeyi
          <select name="level" required defaultValue="">
            <option value="" disabled>Seçin</option>
            <option>Lisans</option><option>Yüksek lisans</option><option>Doktora</option>
          </select>
        </label>
      </div>
      <label className="field">Kendinizi ve bilim tarihine ilginizi kısaca anlatın
        <textarea name="about" rows="5" required />
      </label>
      <label className="field">Transkript (PDF)
        <input type="file" name="transcript" accept="application/pdf" required />
      </label>
      <label className="check"><input type="checkbox" required /> <span>KVKK aydınlatma metnini okudum, kişisel verilerimin işlenmesine onay veriyorum.</span></label>
      <button className="btn btn-lapis" type="submit">Başvuruyu gönder</button>
    </form>
  )
}

function Field({ label, ...props }) {
  return <label className="field">{label}<input {...props} /></label>
}

/* ---------- Haberler ---------- */

export function NewsList() {
  const tags = ['Tümü', ...new Set(news.map((n) => n.tag))]
  const [tag, setTag] = useState('Tümü')
  const list = tag === 'Tümü' ? news : news.filter((n) => n.tag === tag)
  useSeo({ title: 'Haberler' })
  return (
    <>
      <PageHero img="/img/b-bilim-tarihi.jpg" crumbs={[]} title="Haberler" lead={site.newsLead || "Vakıf, müze ve enstitüden haberler, duyurular ve etkinlikler."} />
      <div className="wrap section">
        <div className="filters" role="group" aria-label="Konuya göre süz">
          {tags.map((t) => <button key={t} aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}
        </div>
        <ul className="news-list">
          {list.map((n) => (
            <li key={n.slug}>
              <div className="news-list-slider"><WorkSlider images={[n.img, ...(n.gallery || [])]} alt={n.title} /></div>
              <div>
                <p className="meta">{n.tag}, <time dateTime={n.date}>{formatDate(n.date)}</time></p>
                <h2><Link to={`/haberler/${n.slug}`}>{n.title}</Link></h2>
                <p>{stripTags(n.summary)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

export function NewsDetail() {
  const { slug } = useParams()
  const n = news.find((x) => x.slug === slug)
  useEffect(() => {
    if (!n) return
    const k = 'nv:' + n.slug // oturum başına bir okunma
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1') } catch { /* gizli mod */ }
    fetch(`/api/public/news/${encodeURIComponent(n.slug)}/view`, { method: 'POST', keepalive: true }).catch(() => {})
  }, [n])
  useSeo(n ? { title: n.seo?.title || n.title, description: n.seo?.description || n.summary, image: n.seo?.image || n.img, keywords: n.seo?.keywords, canonical: n.seo?.canonical, noindex: n.seo?.noindex, type: 'article',
    ld: [(base, abs) => ({ '@type': 'NewsArticle', headline: n.title.slice(0, 110), description: n.summary || undefined, datePublished: n.date,
      image: n.img ? [abs(n.img)] : undefined, mainEntityOfPage: base + `/haberler/${n.slug}`, author: { '@id': `${base}/#org` }, publisher: { '@id': `${base}/#org` } })] } : { noindex: true })
  if (!n) return <NotFound />
  const others = news.filter((x) => x.slug !== slug).slice(0, 3)
  return (
    <>
      <PageHero crumbs={[{ to: '/haberler', label: 'Haberler' }]} title={n.title} lead={`${n.tag}, ${formatDate(n.date)}`} />
      <article className="wrap news-detail">
        <Figure src={n.img} ratio="16/9" className="news-detail-cover" />
        <div className="prose news-detail-body">
          {/<[a-z]/i.test(n.summary || '') ? <Html className="prose-lead" html={n.summary} /> : <p className="prose-lead">{n.summary}</p>}
          {n.html ? <Html html={n.html} /> : n.body.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        {n.gallery?.length > 0 && (
          <div className="news-detail-gallery">
            <p className="side-title">Haber galerisi</p>
            <ImageGallery images={n.gallery} alt={n.title} />
          </div>
        )}
      </article>
      {others.length > 0 && (
        <section className="wrap section news-others">
          <div className="section-head"><h2>Diğer haberler</h2></div>
          <NewsSlider items={others} />
        </section>
      )}
    </>
  )
}

/* ---------- İletişim, bağış, diğer ---------- */

export function Contact() {
  const [sent, submit] = useSubmit('contact')
  useSeo({ title: 'İletişim' })
  return (
    <>
      <PageHero img="/img/visit.jpg" crumbs={[]} title="İletişim" lead={site.contactIntro || "Ziyaret, seminer, kütüphane randevusu ve diğer tüm sorularınız için bize yazın."} />
      <div className="wrap contact">
        <div>
          <dl className="facts facts-stack">
            <div><dt>Adres</dt><dd>{site.address}</dd></div>
            <div><dt>Telefon</dt><dd><a href={`tel:${(site.phone || '').replace(/\s/g, '')}`}>{site.phone}</a></dd></div>
            <div><dt>E-posta</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></div>
            <div><dt>Ziyaret saatleri</dt><dd>{site.hours}</dd></div>
          </dl>
          <iframe
            className="map"
            title="Gülhane Parkı’ndaki müzenin haritası"
            src={/^https:\/\/www\.google\.com\/maps/.test(site.mapEmbedUrl || '') ? site.mapEmbedUrl : `https://www.google.com/maps?q=${encodeURIComponent(site.address || site.name || '')}&output=embed`}
            loading="lazy"
          />
        </div>
        {sent ? <p className="notice">Mesajınız gönderildi. En geç iki iş günü içinde dönüş yapacağız.</p> : (
          <form className="form" onSubmit={submit}>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
            <h2>Bize yazın</h2>
            <Field label="Ad soyad" name="name" required autoComplete="name" />
            <Field label="E-posta" name="email" type="email" required autoComplete="email" />
            <label className="field">Konu
              <select name="topic">
                {(site.contactTopics || 'Genel,Müze ziyareti,Seminer talebi,Kütüphane randevusu,Burs,Basın').split(',').map((t) => t.trim()).filter(Boolean).map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="field">Mesajınız<textarea name="message" rows="6" required /></label>
            <label className="check"><input type="checkbox" required /> <span>KVKK aydınlatma metnini okudum.</span></label>
            <button className="btn btn-lapis" type="submit">Mesajı gönder</button>
          </form>
        )}
      </div>
    </>
  )
}

const paras = (t) => String(t || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)

export function Donate() {
  const amounts = (site.donateAmounts || '250,500,1000,2500').split(',').map((x) => +x.trim()).filter((x) => x > 0)
  const [amount, setAmount] = useState(amounts[1] || amounts[0] || 500)
  useSeo({ title: 'Bağış' })
  const ibans = [['IBAN (TL)', site.ibanTl], ['IBAN (USD)', site.ibanUsd], ['IBAN (EUR)', site.ibanEur]].filter(([, v]) => v)
  const payUrl = /^https:\/\//.test(site.donateUrl || '') ? site.donateUrl : ''
  return (
    <>
      <PageHero crumbs={[]} title="Destek olun" lead={site.donateLead || 'Bağışlarınız burslara, yayınlara ve müze eğitim programlarına aktarılır.'} />
      <div className="wrap contact">
        <div className="prose">
          <h2>Bağışınız nereye gider?</h2>
          {paras(site.donateText || 'Bilim tarihi öğrencilerinin burslarına, Fuat Sezgin külliyatının yeni baskılarına ve okullar için ücretsiz seminer programlarına.').map((t) => <p key={t}>{t}</p>)}
          <h2>Havale ve EFT</h2>
          <dl className="facts facts-stack">
            <div><dt>Alıcı</dt><dd>{site.name}</dd></div>
            {site.bankName && <div><dt>Banka</dt><dd>{site.bankName}</dd></div>}
            {ibans.length ? ibans.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)
              : <div><dt>IBAN</dt><dd className="pending">Vakıf tarafından girilecek</dd></div>}
            <div><dt>Açıklama</dt><dd>Bağış, ad soyad</dd></div>
          </dl>
        </div>
        {payUrl && (
          <form className="form" onSubmit={(e) => { e.preventDefault(); window.open(`${payUrl}${payUrl.includes('?') ? '&' : '?'}amount=${amount}`, '_blank', 'noopener') }}>
            <h2>Online bağış</h2>
            <fieldset className="amounts">
              <legend>Tutar</legend>
              {amounts.map((a) => (
                <button type="button" key={a} aria-pressed={amount === a} onClick={() => setAmount(a)}>{a.toLocaleString('tr-TR')} ₺</button>
              ))}
            </fieldset>
            <Field label="Başka bir tutar (₺)" type="number" min="10" value={amount} onChange={(e) => setAmount(+e.target.value)} />
            <button className="btn btn-gold" type="submit">{amount.toLocaleString('tr-TR')} ₺ bağışla</button>
          </form>
        )}
      </div>
    </>
  )
}

export function Kvkk() {
  useSeo({ title: 'KVKK aydınlatma metni' })
  return (
    <>
      <PageHero crumbs={[]} title="KVKK aydınlatma metni" lead="Kişisel verilerin korunması hakkında bilgilendirme." />
      <div className="wrap section prose">
        {paras(site.kvkkText || 'Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında vakıf tarafından hazırlanarak yayımlanacaktır.').map((t) => <p key={t}>{t}</p>)}
      </div>
    </>
  )
}

export function NotFound() {
  useSeo({ title: 'Sayfa bulunamadı', noindex: true })
  return (
    <div className="wrap section notfound">
      <Astrolabe />
      <h1>Bu sayfa bulunamadı</h1>
      <p>Adres değişmiş ya da sayfa kaldırılmış olabilir.</p>
      <Link to="/" className="btn btn-lapis">Ana sayfaya dön</Link>
    </div>
  )
}

// Kapak seçilmemiş sayfaların yedek görseli; kendi görseli olmayan gruplar (kütüphane, araştırmalar) ortak görseli kullanır
const groupBanner = (group) =>
  `/img/b-${['fuat-sezgin', 'vakif', 'muze', 'enstitu'].includes(group) ? group : 'bilim-tarihi'}.jpg`

export function PageHero({ crumbs, title, lead, img }) {
  // Haberler, İletişim gibi sabit sayfaların görseli admin > Genel Ayarlar > Kapak görselleri'nden gelir
  const banner = site.heroes?.[useLocation().pathname.split('/')[1]] || img
  return (
    <section className="page-hero" style={banner ? { '--banner': `url("${banner}")` } : undefined}>
      <SocialLinks className="on-hero" />
      <div className="wrap">
        <nav className="crumbs" aria-label="Konum">
          <Link to="/">Ana sayfa</Link>
          {crumbs.map((c) => typeof c === 'string'
            ? <span key={c}>{c}</span>
            : <Link key={c.to} to={c.to}>{c.label}</Link>)}
        </nav>
        <h1>{title}</h1>
        {lead && <p className="page-lead">{stripTags(lead)}</p>}
      </div>
    </section>
  )
}
