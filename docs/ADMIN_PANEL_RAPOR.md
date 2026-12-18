# İBTAV İçerik Yönetim Paneli (CMS) — Analiz ve Mimari Raporu

Tarih: 2026-10-15 · Hazırlayan: Jcode (Product/BA/Architect/DB/API/UX/Security/QA rolleri birleşik)

## 1. Mevcut Durum (Discovery)

- Site: React 18 + react-router-dom 6 + Vite 5, tek SPA (`frontend/`).
- İçerik tamamen statik: `frontend/src/content.js` içinde gömülü JS nesneleri
  (`site`, `nav`, `pages`, `news`, `artifacts`, `heroSlides`, `stats`, `museumCategories`).
- Sayfa render mantığı `pages.jsx` + `components.jsx` içinde; sayfa "tür"leri zaten
  var ama kod seviyesinde: `kind` alanı (`timeline`, `list`, `people`, `gallery`,
  `videos`, `program`, `museum`, `tour`, `scholarship`) → `KindView` switch'i ile
  görünüme çevriliyor.
- Backend, veritabanı, kimlik doğrulama **yok**. Form gönderimleri sahte
  (`useFakeSubmit`, sadece "gönderildi" mesajı gösterir).
- Proje bir git deposu değil (`.git` yok) → versiyon kontrolü/rollback yok, bu riski
  azaltmak için her değişiklikten önce yedek alınacak.
- SEO: `index.html` içinde statik `<meta description>` + başlık var, sayfa bazlı
  meta/OG/structured data yok. AI-bot/GEO (generative engine optimization) için hiç
  altyapı yok (robots, sitemap, JSON-LD, llms.txt vb. mevcut değil).

## 2. Kapsam (Kullanıcı Talebi → Modüller)

| # | Modül | Açıklama |
|---|-------|----------|
| 1 | Kimlik & Roller | Admin/Editör/Görüntüleyici rolleri, giriş, oturum |
| 2 | Sayfa Yönetimi | Mevcut sayfaları düzenleme + **yeni sayfa** + **yeni sayfa türü (şablon)** oluşturma |
| 3 | Haber Yönetimi | CRUD, kapak görseli, galeri, etiket, yayın tarihi/durumu |
| 4 | Banner Yönetimi | Ana sayfa hero slider + iç sayfa banner görselleri |
| 5 | Popup Yönetimi | Açılış popup'ının içeriği, açık/kapalı, gösterim kuralı |
| 6 | Ana Sayfa Yönetimi | Hero, istatistikler, bölüm sıralaması, vitrin eserler |
| 7 | Genel Ayarlar | Kurum bilgisi, sosyal medya, iletişim bilgileri, harita |
| 8 | SEO & AI-bot (GEO) | Sayfa bazlı meta/OG, robots.txt, sitemap.xml, JSON-LD, llms.txt |
| 9 | İletişim Formu | Form alanlarının yönetimi + gelen mesajların panelde listelenmesi |
| 10 | Medya Kütüphanesi | Görsel yükleme/listeleme (tüm modüllerin ortak ihtiyacı) |
| 11 | Audit Log | Kim, ne zaman, neyi değiştirdi (hesap verebilirlik) |

## 3. Mimari Kararlar

### 3.1 Genel yaklaşım
Mevcut `frontend/` **bozulmadan** kalacak; `content.js`'in şekli (alan adları)
korunarak kademeli olarak API'den veri çekmeye geçirilecek (AGENTS.md'de zaten
bu niyet not edilmişti: *"Backend/CMS geldiğinde bu dosyanın yerini API çağrıları
alacak"*). Bu, riski düşürür: public site her an çalışır durumda kalır.

### 3.2 Üç proje yapısı
```
IBTAV/
  frontend/   # mevcut halka açık site (değişmeden kalır, kademeli API bağlanır)
  backend/    # YENİ: Node.js + Express API + SQLite
  admin/      # YENİ: Vite + React admin paneli (ayrı SPA, /admin altında servis edilir)
  docs/       # bu rapor ve ilerideki teknik notlar
```
Neden ayrı admin SPA (monolith yerine)? Çünkü admin ve public site tamamen farklı
kullanıcı/erişim/UX gereksinimlerine sahip; ayrı build = public bundle büyümez,
admin kodu halka açık sitede taşınmaz, güvenlik yüzeyi netleşir.

### 3.3 Backend teknolojisi
- **Node.js + Express** — frontend ile aynı dil/ekosistem, kurulum sürtünmesi yok.
- **SQLite (better-sqlite3)** — tek dosya veritabanı, sunucu kurulumu gerektirmez,
  bu projenin ölçeğine (bir vakıf kurumsal sitesi) tam uygun, dosya tabanlı yedekleme
  kolay. PostgreSQL/MySQL gibi ayrı bir servis yönetimi gerektirmez.
- **JWT (jsonwebtoken) + bcrypt** — stateless auth, basit rol kontrolü.
- **multer** — görsel/dosya yükleme (haber görselleri, banner, medya kütüphanesi).
- Dosyalar `backend/uploads/` altında saklanır, statik olarak servis edilir.

### 3.4 Veri modeli (özet şema)

```
users            id, email, password_hash, name, role(admin|editor|viewer), created_at
page_types       id, key, label, schema_json      -- "sayfa türü" = alan şeması (kind + data şekli)
pages            id, group_key, slug, title, lead, body_json, page_type_id, data_json,
                 status(draft|published), seo_title, seo_description, seo_image,
                 og_title, og_description, structured_data_json, updated_by, updated_at
nav_items        id, group_key, group_label, slug, label, sort_order   -- menü yapısı (eski nav[])
news             id, slug, title, date, tag, summary, body_json, cover_image,
                 gallery_json, status, seo_title, seo_description, updated_at
banners          id, placement(home_hero|section|...), img, kicker, title, lead,
                 actions_json, sort_order, active, starts_at, ends_at
popups           id, title, active, items_json(haber referansları veya özel içerik),
                 show_rule(once_per_session|always), starts_at, ends_at
home_sections    id, section_key, title, visible, sort_order, config_json
                 -- hero, stats, news, visit, museum-band, sezgin-quote, paths
site_settings    key, value_json      -- tek satır key-value: name, phone, email, address,
                                        hours, social[], map_embed_url, seo_defaults, robots_txt,
                                        ai_bot_policy, llms_txt, analytics_ids
contact_messages id, name, email, topic, message, created_at, read, source(contact|donate|scholarship)
media            id, filename, url, alt, uploaded_by, created_at
audit_log        id, user_id, action, entity, entity_id, diff_json, created_at
```

`page_types.schema_json` yaklaşımı mevcut `kind` sistemini genelleştirir: yeni bir
sayfa türü eklemek = yeni bir şema kaydı (örn. alanlar: `timeline[{year,text}]`)
+ admin tarafında o şema için otomatik form üretimi (JSON-schema tabanlı basit form
render'ı). Geliştirici her yeni tür için kod yazmak zorunda kalmaz; en azından
"liste", "kişiler", "zaman çizelgesi", "galeri" gibi mevcut türler için panelden
veri girilebilir. Tamamen yeni bir **görünüm** (farklı CSS/layout) gerekiyorsa bu
yine `frontend/src` içinde bir React bileşeni gerektirir — CMS içerik üretir, ama
sıfırdan özgün vitrin tasarımları kod gerektirir (gerçekçi sınır, raporda açıkça not
edilmeli).

### 3.5 API tasarımı (REST)
```
POST   /api/auth/login
GET    /api/auth/me
--- roller: admin tam yetki, editor içerik CRUD (kullanıcı yönetimi hariç), viewer salt-okunur
GET/POST            /api/news            GET tekil/PUT/DELETE /api/news/:id
GET/POST            /api/pages           GET tekil/PUT/DELETE /api/pages/:id
GET/POST            /api/page-types      ...
GET/POST            /api/banners         ...
GET/POST            /api/popups          ...
GET/PUT             /api/home-sections
GET/PUT             /api/settings        (tek nesne gibi davranır: GET tümünü döner, PUT merge eder)
GET                 /api/contact-messages   PATCH /:id (read)
POST                /api/contact           (public, formdan gelir, rate-limit'li)
GET/POST            /api/media            POST = dosya yükleme (multer)
GET/POST/DELETE     /api/users             (sadece admin)
GET                 /api/public/*          (auth gerektirmeyen, yalnızca published içerik — public site bunu kullanacak)
```
Güvenlik: Tüm `/api/*` admin uçları JWT + rol middleware ile korunur. `/api/public/*`
ve `POST /api/contact` herkese açık ama rate-limited (`express-rate-limit`) ve
girdi doğrulamalı (zod).

### 3.6 SEO / AI-bot (GEO) planı
- Her `pages` ve `news` kaydında `seo_title`, `seo_description`, `seo_image`,
  `structured_data_json` (JSON-LD) alanları.
- `site_settings` içinde global `robots_txt` ve `llms_txt` metinleri + `ai_bot_policy`
  (hangi botlara izin/engel) — panelden düzenlenip backend `/robots.txt`, `/llms.txt`
  uçlarından servis edilir.
- `sitemap.xml` yayınlanan sayfa/haber listesinden otomatik üretilir (statik dosya
  değil, dinamik endpoint).
- Public frontend tarafı: React SPA olduğundan arama motoru/AI bot'ların içerik
  görmesi için ileride SSR/prerender (örn. `vite-plugin-ssr` ya da basit bir
  prerender adımı) ayrı bir iyileştirme olarak önerilir — bu rapor kapsamında not
  edilir, bu fazda zorunlu değildir.

### 3.7 Admin UI
- Vite + React, `react-router-dom`, basit kendi CSS'i (lapis/gold paleti ile
  tutarlı ama sade bir "dashboard" görünümü — public sitenin tasarım dilini taşımaz,
  üretkenliğe odaklı tablo/form arayüzü).
- Sayfa yapısı: Login → Layout(sidebar: Haberler, Banner, Popup, Ana Sayfa, Sayfalar,
  Sayfa Türleri, Ayarlar, İletişim Mesajları, Kullanıcılar) → her modül liste+form.
- Rich içerik (body paragrafları) için basit textarea/paragraf-dizisi editörü
  (ağır bir WYSIWYG kütüphanesi başta gerekmez — ponytail: ihtiyaç doğarsa eklenir).

### 3.8 Aşamalı entegrasyon (riskten kaçınma)
1. Backend + admin panel bağımsız çalışır, veritabanı seed'i `content.js`'ten
   bire bir aktarılır (script).
2. Public `frontend` önce **dokunulmadan** kalır (statik `content.js` ile çalışır).
3. İlk entegrasyon adımı: `site_settings` ve `news` için public API bağlanır
   (en yüksek değer/en düşük risk). Diğer modüller kullanıcı onayıyla kademeli bağlanır.
4. Her adımda Playwright ile gerçek tarayıcı doğrulaması + ekran görüntüsü.

## 4. Riskler ve Azaltımlar
- **Git yok** → her büyük adımdan önce ilgili dosyaların kopyası `docs/_backup/`
  içine alınır (geri dönüş noktası).
- **SQLite dosyası kaybı** → `backend/data/ibtav.sqlite` düzenli olarak
  `docs/_backup/` içine kopyalanabilir; üretime çıkarken gerçek yedekleme
  stratejisi (cron + offsite) ayrıca planlanmalı.
- **Tek sunucu / tek dosya DB ölçek sınırı** → vakıf sitesi trafiği için yeterli;
  büyürse Postgres'e geçiş şema uyumluluğu korunarak yapılabilir.
- **SPA SEO sınırı** → yukarıda 3.6'da not edildi, ayrı faz.

## 5. Yol Haritası (bu oturumda yapılacaklar)
1. `backend/`: Express + better-sqlite3 + şema migrasyonu + seed (content.js'ten).
2. Auth (JWT/bcrypt) + rol middleware.
3. Tüm modüller için CRUD API.
4. `admin/`: Vite+React, login + layout + her modül için liste/form ekranı.
5. Public frontend: en azından `site_settings` + `news` + `banners`(hero) + `popups`
   API'den çekilecek şekilde bağlanır (content.js fallback olarak kalır).
6. Playwright ile admin akışları (login, haber ekleme/düzenleme, ayar güncelleme,
   public sitede yansımasının görülmesi) doğrulanır, ekran görüntüsü alınır.
7. AGENTS.md güncellenir.
