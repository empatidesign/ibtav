# İBTAV (İslam Bilim Tarihi Araştırma Vakfı) sitesi

## Özet
React + Vite tek sayfa uygulaması (JSX, react-router). Vakıf tanıtım sitesi: ana sayfa, haberler,
müze/enstitü/bilim tarihi bölümleri, iletişim. Kurumsal kimlik: lapis (lacivert) + gold (altın) renk paleti.
Üç parça: `frontend/` (public site, değişmeyecek), `backend/` (Express + better-sqlite3 API, tamamlandı),
`admin/` (React + Vite admin CMS paneli, tamamlandı — haberler/sayfalar/banner/popup/menü/medya/ayarlar/kullanıcı/audit yönetimi).

## Çalıştırma ve test
- `cd frontend && npm run dev` (vite dev server, public site)
- `cd backend && npm run dev` (plain `node src/server.js`, **watch modu yok** — kod değişikliğinden sonra
  süreci elle durdurup yeniden başlatmak gerekir, otomatik yansımaz). Port **4003** (bkz. not aşağıda, 4000
  bu makinede başka bir projeyle çakışıyor).
- `cd admin && npm run dev` (vite dev server, admin panel). Port 5174.
- `npm run build` (prod build, dist/)
- Git: github.com/empatidesign/ibtav (main). .env, backend/data, backend/uploads, dist repoda yok.
- Migration: sunucu açılışında otomatik (db.js idempotent şema + `backend/migrations/*.sql` sırayla bir kez, `schema_migrations`). Yeni değişiklik = yeni `00N_ad.sql`. Elle: `npm run migrate`.
- Gerçek doğrulama için geçici olarak `npm install -D playwright && npx playwright install chromium`
  kurulup headless test betiği yazılır, iş bitince `npm uninstall playwright` ile temizlenir (kalıcı devDependency bırakılmaz).
- **Port notu:** `backend/.env`'deki `PORT` değeri `4003`. Standart `4000` portu bu makinede başka bir proje
  (`wanexcrm`, ayrı PID) tarafından kalıcı olarak işgal ediliyor; çakışma önlemek için İBTAV backend'i kalıcı
  olarak 4003'e taşındı. `admin/vite.config.js` proxy ayarları (`/api`, `/uploads`) da 4003'ü hedefliyor.
  Yeni bir ortamda çalışırken 4000 boşsa `.env` ve `vite.config.js`'i tekrar 4000'e almak gerekmez, sadece
  ikisi birbiriyle tutarlı olsun yeterli.

## Admin panel (admin/ + backend/)
- Giriş: `admin@ibtav.org` / `ibtav2026!` (ilk girişten sonra değiştirilmeli). JWT tabanlı auth.
- **Rol & yetki (2026-12-14):** DB'de `roles` tablosu (permissions_json, `modül.view|edit|delete`), `PERM_MODULES` db.js'te.
  Backend `requirePerm`/`guardModule` (auth.js), frontend `hasPerm` (auth.jsx; admin hep geçer). Admin'de `/roles`
  (`RolesPage.jsx`, modül × eylem matrisi, sistem rolü salt okunur). Kullanıcılar: `active`, `created_by` (alt hesap);
  admin olmayan sadece kendi oluşturduğu hesapları görür, sadece kendi yetkilerinin alt kümesi olan rolleri atayabilir.
  `App.jsx` menü ve rotalar `perm` alanı/`Gate` ile gizlenir. Config'lerde `writeRoles` artık yok (CrudPage `basePath`'ten modülü türetir).
- `backend/src/crud.js` — genel `crudRouter` helper'ı (banners/popups/home_sections/nav_items gibi checkbox'lı
  modüller için). `toBindValue()` boolean alanları SQLite için 1/0'a çevirir (better-sqlite3 JS boolean bind edemez —
  bu kök nedenden kaynaklanan bug düzeltildi, bkz. Bilinen sorunlar geçmişi).
- Admin panel SEO açısından gizli olmalı (noindex/nofollow).
- PUT endpoint'leri tam obje bekliyor (partial update yok).
- **Layout (2026-10-16):** `admin/src/styles.css` yeniden yazıldı (CSS custom property'ler genişletildi,
  responsive breakpoint'ler eklendi); `App.jsx`'teki `Layout` component'i mobil hamburger menü + overlay +
  kayan sidebar ile güncellendi; `MediaPage.jsx`'teki inline style'lar CSS class'larına taşındı. `Login.jsx`
  zaten uyumluydu, değiştirilmedi. Marka renkleri korundu (lapis `#0E1F45`, gold `#C9A227`).
- **Audit kararları (bilinçli olarak düzeltilmedi):** `vite`/`esbuild` dev-only güvenlik uyarıları sadece
  yerel dev sunucusunu etkiliyor, prod build'e yansımıyor — düzeltme ertelendi. `react-router-dom`'daki
  open-redirect bulgusu bu projede pratikte sömürülemez (admin panelde kullanıcı kontrollü redirect girişi
  yok) — düzeltme gereksiz görülüp bırakıldı.

## Çok dillilik (i18n) altyapısı (2026-12-13)
- `backend/src/i18n.js`: `LANGS`/`EXTRA_LANGS`, `pickLang(req)` (query `?lang=`, varsayılan TR), `withTranslation`/`withTranslationList`
  (satırdaki `translations_json` alanından dile göre override).
- `translations_json` jsonFields olarak `news.js`/`pages.js`/`content.js` CRUD route'larına eklendi.
- `backend/src/routes/public.js` tüm public endpoint'lerde (`/settings`,`/nav`,`/pages`,`/news`,`/banners`,`/popups`,
  `/home-sections`,`/bundle`) `pickLang` + `withTranslation(List)` uyguluyor.
- **Otomatik çeviri (2026-12-14):** `backend/src/autoTranslate.js`, `crud.js` POST/PUT sonrası `queueTranslate(table,id,TRANSLATABLE[table])`
  ile TR alanları EN/AR/DE'ye arka planda çevirir (Google gtx endpoint, 400ms aralık, 429'da backoff). Alan listesi
  `i18n.js` `TRANSLATABLE` (public.js de bunu kullanır). `translations_json._auto[field]="srcHash:outHash"`: elle
  düzenlenen çeviri asla ezilmez, kaynak değişmediyse atlanır. Sunucu açılışında `translateAll` tüm kayıtları sıraya alır.
  Kapatma: `site_settings` key `i18n` = `{"autoTranslate":false}`.
- **Admin (2026-12-14):** login bordo/altın palet + dev auto-login; sidebar daraltma (mobilde gizli).
- **Henüz yapılmadı:** admin editörlerine (News/Pages/Banners) dil sekmeli form UI; frontend `LangMenu`'nün gerçek dil
  değişimini tetiklemesi ve `content.js` statik verisinden `/bundle?lang=` API'sine geçiş.

- **Dil bazlı gizleme:** `translations_json[lang].hidden=true` → kayıt o dilde listeden/menüden düşer, detay 404
  (`isHiddenIn` in `i18n.js`). Admin formunda dil sekmesinde "Bu kaydı X sitede gösterme" checkbox'ı.
- **Güvenlik:** `requireAuth` her istekte kullanıcıyı DB'den doğrular (silinen/rolü düşen token geçersiz);
  bulk ids limiti; contact limiter temizliği. Backend Node 22 (`/usr/local/bin/node`) ile çalışmalı.
- **XSS:** HTML gösterilirken temizleniyor (frontend `Html` + admin `editors.jsx sanitizeHtml`, DOMParser allowlist). Admin editöre
  yüklenen değer de sanitize edilir. HTML'i ayrıştırmak için `createElement+innerHTML` kullanma (inert değil), DOMParser kullan.
- **Performans:** `db.js` sonunda indeksler (news/pages/works/banners/nav/contact). Public API `Cache-Control: max-age=60` +
  Express ETag (304). `/api/public/news?limit=&offset=` isteğe bağlı sayfalama, `X-Total-Count` başlığı.
- **Prod notu:** `.env`'de `CORS_ORIGINS` tanımlanmazsa CORS herkese açık; prod'da mutlaka doldur.
- Admin turu (19 sayfa + yeni kayıt formları) Playwright ile 0 hata, 2026-12-13.
- `frontend/public/img` optimize edildi (9 MB → 3 MB, `kitaplar.png` → `kitaplar.webp`, DB referansları da güncellendi).
  Login'de kullanıcı yoksa da bcrypt çalışır (timing ile e-posta tespiti engellendi). `page_views` 400 günden eskiyi açılışta siler.

## Menü (nav) yönetimi — ağaç görünümü + harici link (2026-12-13)
- `nav_items` tablosuna `link_type` (`internal`/`external`, varsayılan `internal`) ve `url` (serbest metin) kolonları eklendi.
- Admin: `admin/src/NavPage.jsx` — genel `CrudPage` yerine özel sayfa. Gruplar kart halinde ayrı ayrı gösterilir, her
  grup içi öğeler drag&drop ile sıralanır, gruplar da kendi aralarında sıralanabilir (`group_sort_order`). Düzenleme
  modalında "site içi sayfa (slug)" / "harici-özel adres (url)" radio seçimi var. `App.jsx`'te `/nav` route'u
  `NavPage`'e bağlandı, `modules.jsx`'teki eski `navConfig` kaldırıldı. CSS: `styles.css` sonunda `.nav-tree*` sınıfları.
- Public API (`/api/public/nav`, `/api/public/bundle`) artık her öğede `linkType`/`url` de döndürüyor.
- Frontend `components.jsx` `Header` nav render'ı `linkType==='external'` olan öğeleri `<a target="_blank">` ile açıyor
  (not: frontend henüz statik `content.js` verisini kullanıyor, gerçek API entegrasyonu yukarıdaki i18n maddesinde bekliyor).
- Playwright ile doğrulandı: admin `/nav` sayfasında 5 grup ayrı kart halinde render oluyor, "harici" radio seçilince
  URL alanı görünüyor, konsol hatası yok.

- **Audit (2026-12-14):** `audit_log` tablosuna `ip`, `user_agent`, `details` (JSON: `title`, `changes[{field,from,to}]`, `count`) eklendi.
  `logAudit(email, action, entity, id, details)`; IP/UA `AsyncLocalStorage` (`auditCtx`, server.js middleware) ile otomatik.
  crud.js update'te sadece değişen alanlar loglanır. `GET /api/audit?user&action&entity&from&to&q&page&limit` → `{rows,total,facets}`.
  `AuditLogPage.jsx`: filtreler, gün/kullanıcı/modül gruplama, sayfalama, satıra tıklayınca detay + diff.
- Backend'i elle başlatırken `node --env-file=.env src/server.js` kullan (yoksa 4000'e düşer).

## Haber kategorileri + manşet + okunma (2026-12-14)
- `news_categories` tablosu (ilk açılışta mevcut `tag`'lerden seed), CRUD: `/api/news/categories` (news yetkisi). Admin: `/news-categories`.
- `news`: `category_id`, `headline` (''|manset|surmanset), `view_count` (yalnızca `POST /api/public/news/:slug/view` artırır, frontend sessionStorage ile oturumda 1 kez).
- Bundle: manşet > sürmanşet sıralaması, pasif kategorideki haberler gizli, `category`/`headline`/`views` alanları.

## Popup (2026-12-14, Sultangazi admin yapısı örnek alındı)
- `popups`: `content_type` (image|html|news), `image`, `body_html` (richtext editör), `link_url`/`link_target`, `device` (all|desktop|mobile), `sort_order`, tarih aralığı. Doğrulama `content.js` `validatePopup`.
- Bundle `popups[]` döner, frontend `SitePopup` cihaza uyan ilkini gösterir (oturum anahtarı popup id bazlı). Admin form alanları `showIf` ile tipe göre görünür (`FormGrid`).

## Dosya haritası (frontend/src)
- **İçerik tamamen DB'den (2026-12-14):** `content.js` artık sadece boş iskelet. `main.jsx` açılışta `/api/public/bundle`
  ile doldurur, API yoksa bakım mesajı gösterir. Tohum verisi `backend/src/seed-content.js`. Ana sayfa `home_sections`
  (sıra/görünürlük/`config_json` items) ile `pages.jsx` `HOME_SECTIONS` haritasından render olur. Popup `bundle.popup`
  (`rule: always` ise her seferinde). İletişim ve burs formları `/api/contact-messages`'a POST eder (admin > Mesajlar).
  Bağış (IBAN, tutarlar, online ödeme URL'si), KVKK metni, form konuları, burs yönetmeliği linki, logo/favicon,
  telif, harita: admin > Genel Ayarlar ("Sayfa metinleri" sekmesi), `site_settings.site` içinde.
- `components.jsx` — paylaşılan bileşenler: `Astrolabe`, `LangMenu`, `HeroSlider`, `NewsPopup`, `Figure`,
  `NewsSlider` (yatay kaydırılabilir haber kartları, ok butonlu, `.news-track`/`.news-card`/`.news-nav-*`),
  `ImageGallery` (küçük resim grid'i + lightbox; Esc/ok tuşlarıyla gezinme, `.gallery-grid`/`.lightbox*`).
- `pages.jsx` — sayfa bileşenleri: `Home` (hero + `NewsSlider`), `NewsList` (`/haberler` filtreli liste),
  `NewsDetail` (`/haberler/:slug`: üstte büyük ana haber + kapak görseli + metin + `ImageGallery`,
  altta "Diğer haberler" başlıklı `NewsSlider`), diğer kurumsal sayfalar.
- `styles.css` — tüm stiller. Renk değişkenleri: `--lapis`, `--lapis-2`, `--lapis-deep` (koyu ton, hover/slider arka planları için), `--gold`, `--gold-soft`, `--turquoise`, `--marble`, `--white`, `--ink`, `--muted`, `--line`.
  Slider/kart hover'ları `--lapis-deep` kullanır (navbar rengiyle tutarlı, bir ton koyu).

## Kararlar
- Ana sayfa haberler bölümü ve haber detayındaki "Diğer haberler" aynı `NewsSlider` bileşenini kullanır.
- Haber detay sırası: PageHero (başlık/tarih) → kapak görseli → metin → galeri → "Diğer haberler" slider.
- Tüm slider/carousel hover renkleri kurumsal lapis/gold paletiyle uyumlu olmalı (bkz. `--lapis-deep`).
- Her UI değişikliğinden sonra headless Playwright ile gerçek tarayıcı doğrulaması ve ekran görüntüsü
  alınır; test araçları iş bitiminde silinir (bkz. yukarıdaki "Çalıştırma ve test").

## SEO / GEO (2026-12-14)
- `backend/src/seo-meta.js`: rota çözümleyici (`resolveRoute`) + kurum/haber/kitap JSON-LD. `routes/render.js`: `frontend/dist` varsa
  SPA'yı sunar, her sayfaya sunucu taraflı title/description/OG/canonical/JSON-LD/noscript içerik gömer (bot + AI tarayıcıları için), bilinmeyen rota 404.
- `routes/seo.js`: `/robots.txt`, `/sitemap.xml` (sayfa+eser+haber+görsel), `/rss.xml`, `/llms.txt`, `/llms-full.txt` — hepsi DB'den.
- Ayarlar Admin > SEO sekmesinde (`seo` setting): siteUrl, şablon, doğrulamalar, kurum türü/kuruluş/kurucu, AI-bot politikası, llms metni.
  Frontend `useSeo` aynı ayarları + client JSON-LD (`#ld-json`) kullanır.

## Güvenlik (2026-12-14)
- Login: IP rate limit (20/15dk) + e-posta bazlı kilit (5 hata → 15 dk, bellek içi), timing guard, başarısız giriş audit'e yazılır.
- JWT yalnız HS256; `users.pw_changed_at` → şifre değişince eski token'lar geçersiz (change-password yeni token döner).
- İletişim/burs formu: honeypot `website` + doldurma süresi `t` (<3 sn) → sessizce 201 dönüp kaydetmez; e-posta formatı doğrulanır.
- Upload: SVG yasak, sahte/içerik bozuk görsel sharp ile reddedilir. Medya seçicide sürükle-bırak → kırpma editörü.
- curl pentest geçti: SQLi, obje enjeksiyonu, alg=none JWT, path traversal, 3MB JSON (413), helmet başlıkları.

## Bilinen sorunlar / sıradaki işler
**CANLIYA ALIRKEN YAPILACAKLAR (kullanıcı isteği, mutlaka uygula):**
1. `backend/.env`: `NODE_ENV=production`, yeni güçlü `JWT_SECRET` (`openssl rand -hex 48`),
   `CORS_ORIGINS=https://<site>,https://<admin>` (boş kalırsa CORS herkese açık), nginx arkasındaysa `TRUST_PROXY=1`.
2. Admin şifresi `ibtav2026!` değiştirilmeli.
3. nginx: HTTPS, gzip/brotli, `/api` + `/uploads` → backend proxy, frontend/admin `dist/` statik (assets için uzun cache).
4. Admin panel noindex kalsın, port 4003 dışarıya kapalı olsun (sadece nginx erişsin).
5. `backend/data/ibtav.sqlite` ve `backend/uploads/` düzenli yedeklensin.
Geçmiş: `crud.js`'de better-sqlite3 boolean bind hatası → `toBindValue()` ile düzeltildi, backend restart
sonrası Playwright ile 18/18 modül + rol bazlı erişim kontrolü doğrulandı, bkz. Son güncelleme.)

## Çok dilli içerik editör UI'si (2026-12-13, ikinci oturum)
- Admin: `components.jsx`'teki `FormGrid`, alanlardan biri `translatable:true` işaretliyse üstte
  dil sekmeleri (`lang-tabs`, TR/EN/AR/DE) gösterir; TR sekmesi ana `values` üzerinden, diğer diller
  `values.translations_json[lang][key]` üzerinden okunur/yazılır. `modules.jsx`'te news/pages/banners/
  home_sections/works/artifacts/categories modüllerinin başlık/metin alanlarına `translatable:true` ve
  `emptyValues`'a `translations_json: {}` eklendi. `styles.css`'e `.lang-tabs`/`.lang-tab` eklendi.
- Doğrulama: Playwright ile dil sekmeleri arası geçişte alan değerleri doğru ayrışıyor/korunuyor,
  konsol hatası yok; `curl` ile kategori oluşturup `translations_json` içeriğinin doğru kaydedilip
  okunduğu API seviyesinde de doğrulandı. Test araçları/dosyaları temizlendi.

## 4 dilli site (TR/EN/AR/DE) — frontend dil değişimi
- `frontend/src/lang.js`: `LANG_KEY`/`LANGS` (tr/en/ar/de), `getLang()` (localStorage, varsayılan tr),
  `setLang(code)` (localStorage'a yaz + `location.reload()`).
- `main.jsx`: `hydrate()` artık `getLang()` ile aktif dili alıp bundle'ı `/api/public/bundle?lang=${lang}`
  ile çekiyor; `document.documentElement.lang` ve `dir` (ar → `rtl`, diğerleri `ltr`) ayarlanıyor.
- `components.jsx` `LangMenu`: tıklanan dil `setLang()` ile localStorage'a yazılıp sayfa reload ediliyor
  (backend zaten `translations_json`'dan `pickLang` ile çeviriyi uyguluyor, ek işlem gerekmiyor).
- **Önemli:** backend'i `node src/server.js` ile değil mutlaka `npm run dev` (= `node --env-file=.env ...`)
  ile başlat, yoksa `.env`'deki `PORT=4003` okunmaz ve varsayılan 4000'e düşer (wanexcrm ile çakışır).
- Playwright ile doğrulandı: EN seçilince `html[lang=en][dir=ltr]` ve başlık/menü çevrildi; AR seçilince
  `dir=rtl` uygulandı; konsol hatası yok. Test dosyası ve devDependency iş bitince temizlendi.

## Performans / güvenlik denetimi (2026-12-14)
- **Admin→site veri akışı:** `frontend/src/main.jsx`'teki `hydrate()` zaten `/api/public/bundle?lang=` çağırıp
  `content.js` iskeletini DB verisiyle dolduruyor; curl ile doğrulandı, admin değişiklikleri gerçekten yansıyor.
  Daha önce "yansımıyor" izlenimi backend'in `npm run dev` yerine doğrudan `node src/server.js` ile başlatılıp
  `.env`'i okumamasından (yanlış port) kaynaklanıyordu — bkz. yukarıdaki "Çalıştırma ve test" notu.
- **Performans:** görsellerde `loading="lazy"` zaten vardı. `frontend/vite.config.js`'e `manualChunks` eklendi
  (react/react-dom/react-router-dom → ayrı `vendor` chunk), app kodu 204KB tek chunk yerine 40KB app + 163KB
  vendor (gzip 13KB + 53KB) oldu; vendor nadiren değişeceği için tarayıcı cache'inden uzun süre yararlanır.
- **Güvenlik:** backend'de zaten helmet CSP, `/api` ve login için rate-limit, 12 saatlik JWT (+ her istekte DB'den
  rol doğrulama), multer upload limiti (15MB/30 dosya, sharp ile yeniden kodlama/EXIF temizleme) mevcuttu.
  Eklenenler: `/api/track` (ziyaret sayacı) için ayrı sıkı rate-limit (IP başına dakikada 60) eklendi
  (`backend/src/routes/stats.js`), `frontend/index.html`'e CSP meta tag eklendi (public site için ek katman).

## E2E doğrulama (2026-12-14, devam)
Admin→site akışı Playwright ile uçtan uca doğrulandı: admin panelde (`/news`, buton: "Düzenle") bir haberin
başlığına benzersiz marker eklenip kaydedildi, public `/haberler` sayfasında marker anında göründü
(`found:true`, konsol hatası yok), ardından değişiklik geri alındı ve marker'ın kalktığı doğrulandı.
Test scripti (`frontend/e2e-admin-flow.mjs`) ve `playwright` devDependency iş bitince temizlendi (kalıcı bırakılmadı).
Not: admin dev server bazen 5174 dolu olduğunda otomatik 5176'ya kayar; test/manuel kontrol öncesi gerçek
portu terminal logundan teyit et.

## Kod bölme ve font kararı (2026-12-14)
- **Route code splitting:** uygulanmadı, bilinçli karar. Tüm sayfalar tek `pages.jsx` (516 satır) dosyasında;
  vendor chunk ayrıldıktan sonra app kodu zaten 40KB/gzip 13KB — React.lazy ile bölmek için sayfaları ayrı
  dosyalara taşımak gerekir, kazanım (birkaç KB) bu refactor'ün riskine değmiyor (YAGNI).
- **Font yükleme:** zaten doğru yapılandırılmış — `index.html`'de Google Fonts için `preconnect` ve
  `display=swap` mevcut, ek değişiklik gerekmedi.

## Giriş ekranı + şifre sıfırlama (2026-12-14)
- `admin/src/Login.jsx`: split layout (`auth-*` CSS, sol görsel = Ayarlar > `adminLoginImage`), "Şifremi unuttum" modu, `/reset?token=` → `ResetPassword`.
- `backend/src/mailer.js`: nodemailer, ayarlar `site_settings.mail` (gizli anahtar, public API'de yok, sadece admin okur, `pass` maskeli).
- `routes/auth.js`: `/auth/forgot` (hep aynı yanıt), `/auth/reset` (sha256 token, 30 dk, tek kullanım, `pw_changed_at` ile eski oturumlar düşer). Rate limit 5/15dk.
- Admin > Site Ayarları > E-posta (SMTP): sadece admin. `adminUrl` maildeki linkin tabanı.

## Son güncelleme
2026-12-14, commit yok (proje git deposu değil) — performans (vendor chunk split) ve güvenlik (track
rate-limit, frontend CSP meta) iyileştirmeleri yapıldı; admin→site veri akışı curl + Playwright e2e ile
uçtan uca doğrulandı (found:true, hatasız). Önceki: 2026-12-13, frontend `LangMenu` gerçek dil değişimiyle
(`/api/public/bundle?lang=`) entegre edildi, 4 dilli (TR/EN/AR/DE) site tam işlevsel hale geldi.

## 2026-12-14
- Dil sekmesindeki "gösterme" checkbox'ı → Aktif/Pasif `.switch` (admin styles.css). `hidden` semantiği aynı.
- `editors.jsx` RichText: H4/kod bloğu, girinti, iki yana yaslama, üst/alt simge, yazı/vurgu rengi, tablo, HR, geri al/yinele,
  aktif buton durumu, Ctrl+K, tam ekran (Esc), kelime sayacı. Sanitizer'lar (admin + frontend) TABLE/PRE/HR/SUB/SUP ve
  güvenli `style` (sadece text-align, color/background-color hex/rgb) ile senkron tutulmalı.
- **Arayüz çevirileri (2026-12-14):** Admin > Site Ayarları > Arayüz Çevirileri (`/settings/ui`, `UiStringsPage`). `GET /api/settings/ui-strings` → `{strings (ui-strings.json), dict (ui_i18n)}`, kayıt `PUT /settings/ui_i18n`. Otomatik çeviri sadece boş anahtarları doldurur, kaydederken DB'deki güncel elle düzenlemeleri korur.
- **JSON içerik çevirisi (2026-12-14):** `home_sections.config_json`, `pages.data_json`, `banners.actions_json`, `works.body_json` de TRANSLATABLE.
  Admin'de dil sekmesinde JSON alanı boşsa TR kullanılır (placeholder'da TR örnek). Oto-çeviri `tDeep` sadece metin yapraklarını çevirir
  (to/url/img/variant vb. anahtarlar ve /, http ile başlayan değerler korunur). `withTranslation` parse edilmiş satırda obje döndürür.
- **Banner (2026-12-14):** `banners.device` (all|desktop|mobile, admin select). Public `/banners` ve bundle `heroSlides` `starts_at/ends_at` tarih aralığına göre filtreler, frontend hero cihaza göre süzer.
- Arama paneli indeksi artık ilk aramada kurulur (önceden API dolmadan boş kuruluyordu), modül/harici menü linkleri doğru URL'ye gider.
- Admin CSS'ten gradyanlar kaldırıldı (düz renk). Yeni menü öğeleri (Kurullar, Belgeler, Etkinlikler) EN/AR/DE elle çevrildi, DE "Vakıf" = Stiftung.
- Belge `file_size` artık sunucuda dosyadan ölçülür (formdan gelen değere güvenilmez). Admin > Otomatik Çeviri sayfası `i18n.autoTranslate` aç/kapa.
- Renk paleti (2026-12-14): ana bordo `--lapis` #6B0F1A (koyu #4A0A12, açık #861826), krem `--cream` #FCF2E5. Site + admin.
- **Çeviri ucu (2026-12-14):** `autoTranslate.js` önce `translate_a/t?client=dict-chrome-ex` (POST q, ayrı kota) dener, sonra gtx, sonra MyMemory.
  Public API `Cache-Control: no-cache` (admin değişikliği anında yansısın). NavPage: grup/öğe aktif-pasif + alt öğelerle silme.
- **E2E (2026-12-16):** API betiği 55/55 (haber/banner/menü/eser/müze/etkinlik/albüm/kişi/popup: ekle-güncelle-pasif-aktif-sil sitede; ana sayfa bölüm gizle/sırala, menü sıralama, logo/ayar, medya yükleme). Playwright: menü pasif→kalkar, logo değişir.
- **Renk paleti admin'den:** Site Ayarları > Genel > Renk paleti (`site.colors` {lapis,lapis2,lapisDeep,gold,goldSoft,cream,ink}); frontend `main.jsx` hex doğrulayıp CSS değişkenine yazar.
- 2026-12-16: palet admin'de, albüm `images_json` (fotoğraf açıklamaları) TRANSLATABLE, galeri yer tutucusu "Arşiv" UI sözlüğünde. `.env`: yeni JWT_SECRET, CORS_ORIGINS dev portlarına (prod'da domain ile değiştir).
- Domain: ibtav.org (+www, admin.ibtav.org). `deploy/nginx.conf`, `deploy/backup.sh` hazır. SEO siteUrl=https://ibtav.org. Sunucuda .env: NODE_ENV=production, TRUST_PROXY=1.
- **2026-12-16:** GTM (`seo.gtmId`, bundle+main.jsx) ve `seo.headScripts` (render.js head sonuna) artık siteye basılıyor. themeColor varsayılanı bordo #6B0F1A. Doğrulandı: toplu yükleme (3 dosya→webp), SVG red, iletişim formu panele düşüyor, honeypot/hız botları sessizce atılıyor.

## Dile göre URL / slug (2026-12-18)
- `backend/src/slugs.js`: `routeMap(lang)` {trSegment: yerelSegment} (EN/DE kendi, AR=EN; elle `translations_json[lang].slug`), `canonicalPath`, `localPath`.
  Bundle `routes` döner. `render.js` `/en|de|ar/...` yolunu TR kanonik yola çevirir, hreflang (tr/en/de/ar/x-default) basar.
- Frontend: iç yollar hep TR. `lang.js` `createLocalizedHistory` (unstable_HistoryRouter) adres çubuğunu yerelleştirir, `getLang` URL önekinden okur,
  `setLang` aynı sayfanın hedef dildeki adresine gider. Admin'de slug alanları dil sekmeli (news/pages/events).
- Header: marka metni solda, logo her dilde (AR dahil) en sağda.
- Dist değişince backend yeniden başlatılmalı (index.html önbellekte).
- Arayüz metinleri (buton/etiket/boş mesajları, ui-strings.json): Admin > Arayüz Çevirileri'nde 'Türkçe (özel)' sekmesi TR metnini de değiştirir (ui_i18n.tr, bundle her dilde ui döner). E2E doğrulandı.
- sitemap.xml her URL'yi 4 dilde (tr + /en /de /ar, routeMap slug'larıyla) xhtml hreflang + x-default ile verir.

## Sunucu (2026-12-20)
- `ssh srv178` (178.238.238.9, Ubuntu 24.04, Node 22). Kod `/var/www/ibtav` (git clone, kullanıcı `ibtav`), systemd `ibtav` (port 4003),
  nginx `sites-available/ibtav.fuatsezgin.com.tr` (= `deploy/nginx.conf`), admin `/ibtavyonetim`. Yedek cron 03:00 → `/var/backups/ibtav`.
- Güncelleme: `cd /var/www/ibtav && git pull && (cd frontend && npx vite build) && (cd admin && npx vite build) && chown -R ibtav: . && systemctl restart ibtav`.
- SSL: `/usr/local/bin/ibtav-ssl.sh` her 5 dk DNS'i kontrol eder, A kaydı gelince certbot çalıştırır, sonra kendini kaldırır.

## Eserler / Yayınlar düzeni (2026-12-25)
- `SectionPage` `withFeatured`: `list` sayfasında tüm kayıtlar kapaklıysa ve hiçbiri "öne çıkan" değilse galerisi en zengin eser üstte
  (solda `WorkSlider`, sağda açıklama), diğerleri altta `BookSlider`. Kapaksız listeler (çalışma alanları, kaynaklar) düz liste kalır.
- Canlı DB'de 5 eserin `images_json` galerisi eski siteden dolduruldu (`uploads/wp/gas-cilt-01..17.webp` vb.); yerel DB'de bu veri yok.

## Kaydırmalı görseller, kapaklar, sosyal medya (2026-12-26)
- `WorkSlider` (components.jsx) scroll-snap ile çalışır (parmak, ok, nokta). Sayfa galerisi (`gallery_json`, Sayfalar > Kaydırmalı görseller) metnin üstünde `page-slider` olarak çıkar.
- Hero arka planı: sayfanın `cover_image` alanı, yoksa `/img/b-<grup>.jpg`. Haberler, iletişim gibi sabit sayfalar: `site.heroes` (Genel Ayarlar > Kapak görselleri).
- `SocialLinks`: `site.social` hesapları, üst menüde dil ve aramadan sonra (dar ekranda Menü içinde) ve footer'da, yeni sekmede. Adresi boş olan görünmez.
- Eserler/Yayınlar: `featured` işaretli her eser sırayla büyük, kaydırmalı alan olur. Canlıda GAS (20, 30) ve Bilim ve Teknik (26, 36) işaretli.
  Masaüstünde metin sütunu görselin yüksekliği kadardır (`.work-feature-side/-clip`), taşan metin solarak kesilir, tamamı detay sayfasında. 800px altında tam metin.
- Yerel DB canlıdan eski. Eser sayfalarını denerken canlı `/api/public/bundle` verisini kullan. API ile girişte `t` (en az 1500) gönderilmeli.
