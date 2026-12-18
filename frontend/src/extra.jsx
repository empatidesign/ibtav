// Etkinlikler, foto/video galeri, belgeler, kurullar ve site içi arama. Veriler API'den istek anında çekilir.
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Html, Figure, ImageGallery, formatDate, stripTags, useSeo } from './components'
import { PageHero, NotFound } from './pages'
import { getLang } from './lang'

function useApi(path) {
  const [state, setState] = useState({ data: null, error: false })
  useEffect(() => {
    const ac = new AbortController()
    setState({ data: null, error: false })
    const sep = path.includes('?') ? '&' : '?'
    fetch(`/api/public${path}${sep}lang=${getLang()}`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => setState({ data, error: false }))
      .catch((e) => { if (e?.name !== 'AbortError') setState({ data: null, error: true }) })
    return () => ac.abort()
  }, [path])
  return state
}

const Loading = () => <p className="muted" role="status">Yükleniyor…</p>
const Empty = ({ children }) => <p className="muted">{children}</p>

function dateRange(a, b) {
  if (!a) return ''
  const t = (d) => (/T\d\d:\d\d/.test(d) && !d.endsWith('T00:00') ? ` ${d.slice(11, 16)}` : '')
  if (!b || b.slice(0, 10) === a.slice(0, 10)) return formatDate(a) + t(a)
  return `${formatDate(a)} – ${formatDate(b)}`
}

/* ---------- Etkinlikler ---------- */
export function Events() {
  const [when, setWhen] = useState('upcoming')
  const { data, error } = useApi(`/events?when=${when}`)
  useSeo({ title: 'Etkinlikler' })
  return (
    <>
      <PageHero crumbs={[]} title="Etkinlikler" lead="Konferans, seminer, sergi ve atölye programı." />
      <div className="wrap section">
        <div className="filters" role="group" aria-label="Zamana göre süz">
          <button aria-pressed={when === 'upcoming'} onClick={() => setWhen('upcoming')}>Yaklaşan</button>
          <button aria-pressed={when === 'past'} onClick={() => setWhen('past')}>Geçmiş</button>
        </div>
        {error ? <Empty>Etkinlikler yüklenemedi.</Empty> : !data ? <Loading /> : !data.length ? <Empty>{when === 'upcoming' ? 'Yaklaşan etkinlik bulunmuyor.' : 'Geçmiş etkinlik bulunmuyor.'}</Empty> : (
          <ul className="event-list">
            {data.map((e) => (
              <li key={e.id}>
                <div className="event-date" aria-hidden="true">
                  <b>{new Date(e.starts_at).getDate()}</b>
                  <span>{new Date(e.starts_at).toLocaleDateString('tr-TR', { month: 'short', year: 'numeric' })}</span>
                </div>
                <div>
                  <p className="meta">{[e.category, dateRange(e.starts_at, e.ends_at), e.venue].filter(Boolean).join(' · ')}</p>
                  <h2><Link to={`/etkinlikler/${e.slug}`}>{e.title}</Link></h2>
                  {e.summary && <p>{stripTags(e.summary)}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export function EventDetail() {
  const { slug } = useParams()
  const { data: e, error } = useApi(`/events/${encodeURIComponent(slug)}`)
  useSeo(e ? { title: e.title, description: e.summary, image: e.img, type: 'article',
    ld: [(base, abs) => ({ '@type': 'Event', name: e.title, startDate: e.starts_at, endDate: e.ends_at || undefined,
      location: e.venue ? { '@type': 'Place', name: e.venue, address: e.address || undefined } : undefined,
      image: e.img ? [abs(e.img)] : undefined, description: e.summary || undefined, organizer: { '@id': `${base}/#org` } })] } : { noindex: true })
  if (error) return <NotFound />
  if (!e) return <div className="wrap section"><Loading /></div>
  return (
    <>
      <PageHero crumbs={[{ to: '/etkinlikler', label: 'Etkinlikler' }]} title={e.title} lead={[e.category, dateRange(e.starts_at, e.ends_at)].filter(Boolean).join(', ')} />
      <article className="wrap news-detail">
        {e.img && <Figure src={e.img} ratio="16/9" className="news-detail-cover" />}
        <dl className="event-facts">
          <div><dt>Tarih</dt><dd>{dateRange(e.starts_at, e.ends_at)}</dd></div>
          {e.venue && <div><dt>Mekân</dt><dd>{e.venue}{e.address && <><br />{e.address}</>}</dd></div>}
          {e.register_url && <div><dt>Kayıt</dt><dd><a className="btn" href={e.register_url} target="_blank" rel="noopener noreferrer">Kayıt ol</a></dd></div>}
        </dl>
        <div className="prose news-detail-body">
          {e.summary && <p className="prose-lead">{stripTags(e.summary)}</p>}
          {e.body_html && <Html html={e.body_html} />}
        </div>
      </article>
    </>
  )
}

/* ---------- Galeri ---------- */
function embedUrl(u) {
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`
  const vm = u.match(/vimeo\.com\/(\d+)/)
  return vm ? `https://player.vimeo.com/video/${vm[1]}` : null
}

export function Gallery() {
  const [kind, setKind] = useState('photo')
  const { data, error } = useApi(`/albums?kind=${kind}`)
  useSeo({ title: kind === 'video' ? 'Video Galeri' : 'Foto Galeri' })
  return (
    <>
      <PageHero crumbs={[]} title="Galeri" lead="Etkinlik, sergi ve çalışmalarımızdan görüntüler." />
      <div className="wrap section">
        <div className="filters" role="group" aria-label="Galeri türü">
          <button aria-pressed={kind === 'photo'} onClick={() => setKind('photo')}>Foto galeri</button>
          <button aria-pressed={kind === 'video'} onClick={() => setKind('video')}>Video galeri</button>
        </div>
        {error ? <Empty>Galeri yüklenemedi.</Empty> : !data ? <Loading /> : !data.length ? <Empty>Henüz içerik eklenmedi.</Empty> : (
          <ul className="album-grid">
            {data.map((a) => (
              <li key={a.id}>
                <Link to={`/galeri/${a.slug}`}>
                  <Figure src={a.cover} ratio="4/3" />
                  <span className="album-meta">{a.kind === 'video' ? 'Video' : `${(a.images_json || []).length} fotoğraf`}{a.date && `, ${formatDate(a.date)}`}</span>
                  <h2>{a.title}</h2>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export function AlbumDetail() {
  const { slug } = useParams()
  const { data: a, error } = useApi(`/albums/${encodeURIComponent(slug)}`)
  useSeo(a ? { title: a.title, description: a.summary, image: a.cover } : { noindex: true })
  if (error) return <NotFound />
  if (!a) return <div className="wrap section"><Loading /></div>
  const src = a.kind === 'video' && embedUrl(a.video_url || '')
  return (
    <>
      <PageHero crumbs={[{ to: '/galeri', label: 'Galeri' }]} title={a.title} lead={[a.date && formatDate(a.date), a.source].filter(Boolean).join(', ')} />
      <div className="wrap section">
        {a.summary && <p className="prose-lead">{a.summary}</p>}
        {src ? (
          <div className="video-embed"><iframe src={src} title={a.title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" /></div>
        ) : <ImageGallery images={a.images_json || []} alt={a.title} />}
      </div>
    </>
  )
}

/* ---------- Belgeler ---------- */
export function Documents() {
  const { data, error } = useApi('/documents')
  useSeo({ title: 'Belgeler ve Raporlar' })
  const groups = {}
  for (const d of data || []) (groups[d.category || 'Diğer'] ||= []).push(d)
  const size = (n) => (n ? (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`) : '')
  return (
    <>
      <PageHero crumbs={[]} title="Belgeler ve Raporlar" lead="Faaliyet raporları, mali tablolar ve kurumsal belgeler." />
      <div className="wrap section">
        {error ? <Empty>Belgeler yüklenemedi.</Empty> : !data ? <Loading /> : !data.length ? <Empty>Henüz belge eklenmedi.</Empty> :
          Object.entries(groups).map(([cat, list]) => (
            <section key={cat} className="doc-group">
              <h2>{cat}</h2>
              <ul className="doc-list">
                {list.map((d) => (
                  <li key={d.id}>
                    <a href={d.file_url} target="_blank" rel="noopener noreferrer">
                      <span className="doc-ico" aria-hidden="true">PDF</span>
                      <span className="doc-title">{d.title}</span>
                      <span className="meta">{[d.year, size(d.file_size)].filter(Boolean).join(' · ')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </>
  )
}

/* ---------- Kurullar ---------- */
const BOARD_LABELS = { yonetim: 'Yönetim Kurulu', denetim: 'Denetim Kurulu', mutevelli: 'Mütevelli Heyeti', bilim: 'Bilim Kurulu' }
export function People() {
  const { data, error } = useApi('/people')
  useSeo({ title: 'Kurullar' })
  const groups = {}
  for (const p of data || []) (groups[p.board] ||= []).push(p)
  return (
    <>
      <PageHero crumbs={[]} title="Kurullar" lead="Vakfımızın yönetim, denetim ve bilim kurulları." />
      <div className="wrap section">
        {error ? <Empty>Liste yüklenemedi.</Empty> : !data ? <Loading /> : !data.length ? <Empty>Henüz kayıt eklenmedi.</Empty> :
          Object.keys(BOARD_LABELS).concat(Object.keys(groups).filter((k) => !BOARD_LABELS[k])).filter((k) => groups[k]).map((k) => (
            <section key={k} className="people-group">
              <h2>{BOARD_LABELS[k] || k}</h2>
              <ul className="people-grid">
                {groups[k].map((p) => (
                  <li key={p.id}>
                    {p.photo ? <Figure src={p.photo} ratio="1/1" /> : <div className="people-ph" aria-hidden="true">{p.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>}
                    <h3>{p.name}</h3>
                    {p.role && <p className="meta">{p.role}</p>}
                    {p.bio && <p className="people-bio">{p.bio}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </>
  )
}

/* ---------- Arama ---------- */
const TYPE_LABELS = { news: 'Haber', page: 'Sayfa', event: 'Etkinlik', document: 'Belge' }
export function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const [input, setInput] = useState(q)
  const { data, error } = useApi(`/search?q=${encodeURIComponent(q)}`)
  useSeo({ title: q ? `Arama: ${q}` : 'Arama', noindex: true })
  return (
    <>
      <PageHero crumbs={[]} title="Site içi arama" />
      <div className="wrap section">
        <form className="search-form" role="search" onSubmit={(e) => { e.preventDefault(); setParams(input.trim() ? { q: input.trim() } : {}) }}>
          <label htmlFor="sq" className="sr-only">Aranacak kelime</label>
          <input id="sq" type="search" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Haber, sayfa, etkinlik, belge ara" minLength={2} maxLength={80} />
          <button className="btn" type="submit">Ara</button>
        </form>
        {q.length < 2 ? null : error ? <Empty>Arama yapılamadı.</Empty> : !data ? <Loading /> : !data.results.length ? <Empty>“{q}” için sonuç bulunamadı.</Empty> : (
          <ul className="search-results">
            {data.results.map((r, i) => (
              <li key={i}>
                <span className="meta">{TYPE_LABELS[r.type]}{r.date ? `, ${formatDate(r.date)}` : ''}</span>
                <h2>{r.type === 'document' ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a> : <Link to={r.url}>{r.title}</Link>}</h2>
                {r.text && <p>{r.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
