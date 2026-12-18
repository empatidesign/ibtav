// Tüm site içeriği. Backend/CMS geldiğinde bu dosyanın yerini API çağrıları alacak;
// alan adları ve şekil korunursa sayfa bileşenleri değişmez.

export const site = {
  name: 'İslam Bilim Tarihi Araştırma Vakfı',
  short: 'İBTAV',
  tagline: 'Tarihten geleceğe bilim köprüsü',
  // YouTube embed linkleri: gerçek video ID'leriyle değiştirin.
  videos: {
    sezgin: 'https://www.youtube-nocookie.com/embed/videoseries?list=PLfuatsezgin',
    kutuphane: 'https://www.youtube-nocookie.com/embed/videoseries?list=PLkutuphane',
    muze360: 'https://www.youtube-nocookie.com/embed/videoseries?list=PLmuze360',
  },
  names: {
    en: 'Islamic Science History Research Foundation',
    de: 'Forschungsstiftung für islamische Wissenschaftsgeschichte',
    ar: 'مؤسسة بحوث تاريخ العلوم الإسلامية',
  },
  phone: '+90 212 520 20 40',
  email: 'ibtav@ibtav.org',
  address: 'Gülhane Parkı içi, Has Ahırlar Binaları, Sirkeci / Fatih, İstanbul',
  hours: 'Müze: her gün 09.00–16.30',
  social: [
    { label: 'Instagram', href: '#' },
    { label: 'YouTube', href: '#' },
    { label: 'X', href: '#' },
  ],
}

export const nav = [
  {
    key: 'fuat-sezgin', label: 'Fuat Sezgin',
    items: [
      { slug: 'ozgecmis', label: 'Özgeçmiş' },
      { slug: 'eserleri', label: 'Eserleri' },
      { slug: 'kuruluslar', label: 'Öncülüğündeki kuruluşlar' },
      { slug: 'fotograflar', label: 'Fotoğraflar' },
      { slug: 'videolar', label: 'Videolar' },
    ],
  },
  {
    key: 'vakif', label: 'Vakıf',
    items: [
      { slug: 'hakkimizda', label: 'Hakkımızda' },
      { slug: 'yonetim-kurulu', label: 'Yönetim kurulu' },
      { slug: 'mutevelli-heyeti', label: 'Mütevelli heyeti' },
      { slug: 'akademik-kurul', label: 'Akademik kurul' },
      { slug: 'kutuphane', label: 'Kütüphane' },
      { slug: 'yayinlar', label: 'Yayınlar' },
      { slug: 'burslar', label: 'Burslar' },
      { slug: 'muzede-staj', label: 'Müzede staj' },
    ],
  },
  {
    key: 'muze', label: 'Müze',
    items: [
      { slug: 'eserler', label: 'Eserler' },
      { slug: 'sanal-tur', label: '360° sanal tur' },
      { slug: 'animasyonlar', label: 'Animasyonlar' },
      { slug: 'hakkinda', label: 'Müze hakkında' },
    ],
  },
  {
    key: 'bilim-tarihi', label: 'Bilim Tarihi',
    items: [
      { slug: 'calisma-alanlari', label: 'Çalışma alanları' },
      { slug: 'seminerler', label: 'Seminerler' },
      { slug: 'kaynaklar', label: 'Kaynaklar ve bağlantılar' },
    ],
  },
]

// Her sayfa: title, lead, body (paragraf dizisi), kind (özel görünüm), data (görünüme özel veri)
export const pages = {
  'fuat-sezgin': {
    ozgecmis: {
      title: 'Prof. Dr. Fuat Sezgin',
      lead: 'Hayatını İslam medeniyetinin bilim mirasını gün yüzüne çıkarmaya adayan bilim tarihçisi (1924–2018).',
      kind: 'timeline',
      body: [
        'Fuat Sezgin, Arap-İslam bilimlerinin dünya bilim tarihindeki yerini belgelere dayanarak gösteren çalışmalarıyla tanınır. Yüz binlerce el yazmasını tarayarak hazırladığı katalog, bugün de alanın temel başvuru kaynağıdır.',
        'Kurduğu enstitü ve müzelerle yalnızca metinleri değil, o metinlerde tarif edilen aletleri de yeniden üreterek bilim tarihini görünür kıldı.',
      ],
      data: [
        { year: '1924', text: 'Bitlis’te doğdu.' },
        { year: '1943', text: 'İstanbul Üniversitesi’nde Hellmut Ritter’in öğrencisi oldu.' },
        { year: '1954', text: 'Buhârî’nin kaynakları üzerine doktorasını tamamladı.' },
        { year: '1961', text: 'Almanya’ya geçti, Frankfurt Goethe Üniversitesi’nde çalışmaya başladı.' },
        { year: '1967', text: 'Geschichte des arabischen Schrifttums’un ilk cildi yayımlandı.' },
        { year: '1978', text: 'Kral Faysal Uluslararası Ödülü’nü aldı.' },
        { year: '1982', text: 'Frankfurt’ta Arap-İslam Bilimleri Tarihi Enstitüsü’nü kurdu.' },
        { year: '2008', text: 'İstanbul İslam Bilim ve Teknoloji Tarihi Müzesi Gülhane’de açıldı.' },
        { year: '2018', text: 'İstanbul’da vefat etti.' },
      ],
    },
    eserleri: {
      title: 'Eserleri',
      lead: 'Altmış yılı aşan çalışma hayatının başlıca eserleri.',
      kind: 'list',
      // Üstte görsel slider'lı vitrin kartları, altta eski liste.
      featured: [
        {
          meta: 'Duyuru',
          title: 'GAS Dijital Yayın Duyurusu',
          images: ['/img/kitaplar.webp', '/img/n-1.jpg', '/img/n-2.jpg'],
          body: [
            'Prof. Dr. Fuat Sezgin hocamızın yaklaşık yarım asırlık ilmî emeğinin ürünü olan 17 ciltlik Arap-İslam Bilimler Tarihi adlı eşsiz eserini, bugün itibariyle dijital ortamda ve tamamen ücretsiz olarak istifadenize sunmanın heyecanını yaşıyoruz.',
            'Dünyaca tanınan bilim tarihçimiz Prof. Dr. Fuat Sezgin bilimi, medeniyetlerin birbirine devrettiği bir meşale olarak görüyordu. Hocamız kendisini İslam medeniyetinin bilim tarihine yaptığı katkıları araştırmaya, belgelemeye ve bütün insanlığa tanıtmaya adamıştı.',
          ],
        },
        {
          meta: '5 cilt',
          title: 'İslam’da Bilim ve Teknik',
          images: ['/img/a-1.jpg', '/img/a-2.jpg', '/img/a-3.jpg', '/img/a-4.jpg'],
          body: [
            'Müze koleksiyonundaki aletlerin tarihî ve teknik açıklamalarını içeren ansiklopedik eser.',
            'Astronomi, coğrafya, denizcilik, saat teknolojisi, geometri, optik, tıp, kimya, mimari ve savaş tekniği alanlarındaki yüzlerce aleti kaynaklarıyla birlikte tanıtır.',
          ],
        },
      ],
      data: [
        { title: 'Geschichte des arabischen Schrifttums (GAS)', meta: '17 cilt, 1967–2015', img: '/img/kitaplar.webp', body: ['Arapça bilim literatürünün yazar ve el yazması bazında sistematik tarihi.', 'Fuat Sezgin’in 1967–2015 yılları arasında yayımladığı 17 ciltlik eser; Kur’an ilimleri, hadis, tarih, fıkıh, şiir, tıp, kimya, matematik, astronomi ve coğrafya gibi alanlarda yazılmış eserleri ve bunların dünya kütüphanelerindeki yazma nüshalarını tanıtır.', 'Eser, İslam medeniyetinin bilim tarihine katkısını belgeleyen en kapsamlı başvuru kaynağı olarak kabul edilir.'], text: 'Arapça bilim literatürünün yazar ve el yazması bazında sistematik tarihi.' },
        { title: 'Arap-İslam Bilimler Tarihi', meta: 'Türkçe edisyon', img: '/img/n-1.jpg', body: ['GAS’ın Türkçeye kazandırılan tam metni.', 'Tercüme, Fuat Sezgin’in Almanca yayımladığı ciltleri Türk okuyucusu ve araştırmacıları için eksiksiz olarak sunar ve bugün dijital ortamda ücretsiz erişilebilir durumdadır.'], text: 'GAS’ın Türkçeye kazandırılan tam metni.' },
        { title: 'İslam’da Bilim ve Teknik', meta: '5 cilt', img: '/img/a-1.jpg', images: ['/img/a-1.jpg', '/img/a-2.jpg', '/img/a-3.jpg'], body: ['Müze koleksiyonundaki aletlerin tarihî ve teknik açıklamaları.', 'Beş ciltlik eser astronomi, coğrafya, denizcilik, saat teknolojisi, geometri, optik, tıp, kimya, mimari ve savaş tekniği alanlarındaki yüzlerce aleti kaynaklarıyla birlikte tanıtır.'], text: 'Müze koleksiyonundaki aletlerin tarihî ve teknik açıklamaları.' },
        { title: 'Buhârî’nin Kaynakları', meta: '1956', img: '/img/n-3.jpg', body: ['Hadis literatüründe yazılı kaynak geleneğini ortaya koyan doktora çalışması.', '1956’da yayımlanan eser, Buhârî’nin Sahîh’ini oluştururken yazılı kaynaklardan yararlandığını göstererek hadislerin yalnızca sözlü aktarıldığı görüşüne güçlü bir itiraz getirmiştir.'], text: 'Hadis literatüründe yazılı kaynak geleneğini ortaya koyan doktora çalışması.' },
      ],
    },
    kuruluslar: {
      title: 'Öncülüğündeki kuruluşlar',
      lead: 'Fuat Sezgin’in kurduğu ya da kuruluşuna öncülük ettiği kurumlar.',
      kind: 'list',
      data: [
        { title: 'Arap-İslam Bilimleri Tarihi Enstitüsü', meta: 'Frankfurt, 1982', text: 'Yayın ve araştırma merkezi; aynı çatı altında alet müzesi.' },
        { title: 'İslam Bilim ve Teknoloji Tarihi Müzesi', meta: 'İstanbul, 2008', text: 'Gülhane Parkı’nda, rekonstrüksiyon aletlerden oluşan koleksiyon.' },
        { title: 'İslam Bilim Tarihi Araştırma Vakfı', meta: 'İstanbul', text: 'Müze, burs, yayın ve eğitim faaliyetlerini sürdüren vakıf.' },
      ],
    },
    fotograflar: { title: 'Fotoğraflar', lead: 'Arşivden seçilmiş kareler.', kind: 'gallery', data: 12 },
    videolar: { title: 'Videolar', lead: 'Söyleşiler, belgeseller ve konferans kayıtları.', kind: 'videos', data: ['Bilim tarihinin unutulan sayfaları', 'Gülhane’de bir müze kurmak', 'Frankfurt enstitüsünde bir gün', 'Fuat Sezgin ile söyleşi'] },
  },
  vakif: {
    hakkimizda: {
      title: 'Hakkımızda',
      lead: 'Vakfımız, İslam kültür ve medeniyetinin bilim ve teknoloji mirasının daha iyi anlaşılması için çalışır.',
      body: [
        'İslam Bilim Tarihi Araştırma Vakfı, Prof. Dr. Fuat Sezgin’in başlattığı çalışmaların kesintisiz sürmesi amacıyla Gülhane Parkı’ndaki merkez binasında kuruldu.',
        'Müze, enstitü, burs programları, yayınlar ve seminerler aracılığıyla bilim tarihine ilgi duyan herkese, özellikle de genç araştırmacılara kalıcı bir zemin sunmayı hedefliyoruz.',
        'Çalışmalarımızın merkezinde tek bir fikir var: geçmişin bilimsel birikimini bilmek, bugünün bilimine güvenle katkı vermenin ön koşuludur.',
      ],
    },
    'yonetim-kurulu': { title: 'Yönetim kurulu', lead: 'Vakfın yürütme organı.', kind: 'people', data: ['Başkan', 'Başkan vekili', 'Genel sekreter', 'Sayman', 'Üye', 'Üye'] },
    'mutevelli-heyeti': { title: 'Mütevelli heyeti', lead: 'Vakfın karar organı.', kind: 'people', data: ['Üye', 'Üye', 'Üye', 'Üye', 'Üye', 'Üye', 'Üye', 'Üye'] },
    'akademik-kurul': { title: 'Akademik kurul', lead: 'Bilimsel faaliyetlere yön veren danışma kurulu.', kind: 'people', data: ['Astronomi tarihi', 'Tıp tarihi', 'Matematik tarihi', 'Coğrafya tarihi', 'Felsefe tarihi', 'El yazmaları'] },
    kutuphane: {
      title: 'Kütüphane',
      lead: 'Bilim tarihi alanında araştırmacılara açık ihtisas kütüphanesi.',
      body: [
        'Kütüphanemiz Fuat Sezgin’in yayınları, Frankfurt enstitüsünün tıpkıbasım dizileri ve bilim tarihi alanındaki güncel çalışmalardan oluşan bir koleksiyon barındırır.',
        'Araştırmacılar randevu alarak kütüphaneden yararlanabilir. Randevu için iletişim sayfasındaki formu kullanabilirsiniz.',
      ],
    },
    yayinlar: {
      title: 'Yayınlar',
      lead: 'Vakfın yayımladığı ve dağıtımını üstlendiği eserler.',
      kind: 'list',
      featured: [
        {
          meta: 'Yeni yayın',
          title: 'Hatıralarla Fuat Sezgin',
          images: ['/img/sezgin.jpg', '/img/n-4.jpg', '/img/n-5.jpg'],
          body: [
            'Fuat Sezgin’in öğrencileri, meslektaşları ve yakınlarının kaleminden çıkan anıları bir araya getiren derleme, hocanın ilim yolculuğunu insani yönleriyle birlikte anlatıyor.',
            'Kitap, vakfın yayın programı çerçevesinde hazırlanmış olup kütüphanelere ve araştırmacılara ücretsiz olarak ulaştırılmaktadır.',
          ],
        },
        {
          meta: 'Katalog',
          title: 'İslam Bilim ve Teknoloji Tarihi Müzesi Kataloğu',
          images: ['/img/a-5.jpg', '/img/a-6.jpg', '/img/a-7.jpg', '/img/a-8.jpg'],
          body: [
            'Müze koleksiyonunda sergilenen aletlerin fotoğraflarını ve kısa açıklamalarını içeren resimli katalog.',
            'Ziyaretçiler ve öğretmenler için müze gezisine hazırlık niteliğinde başvuru kaynağıdır.',
          ],
        },
      ],
      data: [
        { title: 'Arap-İslam Bilimler Tarihi', meta: '17 cilt', img: '/img/kitaplar.webp', text: 'Fuat Sezgin’in başyapıtının Türkçe edisyonu.', body: ['Fuat Sezgin’in başyapıtının Türkçe edisyonu.', 'Vakıf, Almanca aslından tercüme edilen ciltlerin basımını ve kütüphanelere dağıtımını üstlenmiştir.'] },
        { title: 'İslam’da Bilim ve Teknik', meta: '5 cilt', img: '/img/a-9.jpg', text: 'Müze kataloğu niteliğindeki ansiklopedik eser.', body: ['Müze kataloğu niteliğindeki ansiklopedik eser.', 'Müzedeki aletlerin rekonstrüksiyonlarını, kaynaklarını ve çalışma prensiplerini resimlerle anlatır.'] },
        { title: 'Fuat Sezgin’in Arap-İslam Literatürüne Katkısı', meta: 'İnceleme', img: '/img/n-2.jpg', text: 'Sezgin’in literatür çalışmalarının değerlendirmesi.', body: ['Sezgin’in literatür çalışmalarının değerlendirmesi.', 'Alanın uzmanlarının makalelerinden oluşan kitap, GAS’ın bilim tarihi araştırmalarına etkisini ele alır.'] },
        { title: 'Bilim Tarihi Sempozyumu Bildirileri', meta: 'Bildiri kitabı', img: '/img/n-3.jpg', text: 'Vakfın düzenlediği sempozyumda sunulan bildiriler.', body: ['Vakfın düzenlediği sempozyumda sunulan bildiriler.', 'İslam bilim tarihi, el yazmaları ve müzecilik üzerine yerli ve yabancı araştırmacıların çalışmalarını bir araya getirir.'] },
        { title: 'Müze Rehberi', meta: 'Broşür', img: '/img/a-2.jpg', text: 'Ziyaretçiler için kısa müze gezi rehberi.', body: ['Ziyaretçiler için kısa müze gezi rehberi.', 'Salon salon koleksiyonu tanıtan rehber, müze girişinde ücretsiz olarak dağıtılmaktadır.'] },
      ],
    },
    burslar: {
      title: 'Burslar',
      lead: 'Bilim tarihi alanında öğrenim gören öğrencilere karşılıksız burs.',
      kind: 'scholarship',
      body: [
        'Fatih Sultan Mehmet Vakıf Üniversitesi Bilim Tarihi Bölümü’nü tercih eden lisans öğrencileri ile alanda lisansüstü çalışma yürüten öğrenciler başvurabilir.',
        'Başvurular burs yönetmeliğinde belirtilen takvim içinde alınır ve akademik kurulca değerlendirilir.',
      ],
    },
    'muzede-staj': {
      title: 'Müzede staj',
      lead: 'Müze rehberliği, koleksiyon ve eğitim birimlerinde staj imkânı.',
      body: [
        'Tarih, bilim tarihi, müzecilik, mühendislik ve ilgili bölümlerde okuyan öğrenciler dönemlik staj programına başvurabilir.',
        'Stajyerler müze rehberliği eğitimi alır, ziyaretçi programlarında ve koleksiyon belgelendirme çalışmalarında görev üstlenir.',
      ],
    },
  },
  muze: {
    eserler: { title: 'Eserler', lead: 'Kaynak metinlerden yeniden üretilen 700’den fazla alet ve model.', kind: 'museum' },
    'sanal-tur': { title: '360° sanal tur', lead: 'Müzeyi bulunduğunuz yerden gezin.', kind: 'tour' },
    animasyonlar: { title: 'Animasyonlar', lead: 'Aletlerin nasıl çalıştığını anlatan kısa animasyonlar.', kind: 'videos', data: ['El-Cezerî’nin fil saati', 'Usturlap nasıl kullanılır?', 'Takiyyüddin’in gözlemevi', 'Kamera obskura ve İbnü’l-Heysem', 'Kıble tayini', 'Su yükseltme makinesi'] },
    hakkinda: {
      title: 'Müze hakkında',
      lead: 'İstanbul İslam Bilim ve Teknoloji Tarihi Müzesi, 2008’den bu yana Gülhane Parkı’nda.',
      body: [
        'Müze, Gülhane Parkı’ndaki tarihî Has Ahırlar binalarında yer alır. Koleksiyondaki eserler, Frankfurt’taki enstitüde Fuat Sezgin önderliğinde kaynak metinler esas alınarak yeniden üretilmiştir.',
        'Astronomiden tıbba, denizcilikten mimariye uzanan bölümlerde ziyaretçiler, 8. ve 16. yüzyıllar arasında geliştirilen aletleri ve bu aletlerin bilim tarihindeki etkisini görebilir.',
      ],
    },
  },
  enstitu: {
    hakkinda: {
      title: 'Enstitü hakkında',
      lead: 'Bilim tarihi alanında lisanstan doktoraya akademik eğitim.',
      body: [
        'Enstitü, Fatih Sultan Mehmet Vakıf Üniversitesi iş birliğiyle bilim tarihi alanında akademik programlar yürütür.',
        'Programlarda Arapça, Farsça ve Osmanlı Türkçesi kaynak okuma becerisi ile matematik, astronomi ve tıp tarihi gibi alanlarda uzmanlaşma birlikte hedeflenir.',
      ],
    },
    lisans: { title: 'Lisans', lead: 'Bilim tarihi lisans programı.', kind: 'program', data: { sure: '4 yıl (+1 yıl hazırlık)', dil: 'Türkçe, Arapça ve İngilizce destekli', kontenjan: 'ÖSYM kılavuzunda ilan edilir' } },
    'yuksek-lisans': { title: 'Yüksek lisans', lead: 'Tezli bilim tarihi yüksek lisans programı.', kind: 'program', data: { sure: '2 yıl', dil: 'Türkçe', kontenjan: 'Her dönem ilan edilir' } },
    doktora: { title: 'Doktora', lead: 'Bilim tarihi doktora programı.', kind: 'program', data: { sure: '4 yıl', dil: 'Türkçe', kontenjan: 'Her dönem ilan edilir' } },
    'yaz-okulu': {
      title: 'Yaz okulu',
      lead: 'Uluslararası katılımlı, yoğun içerikli bilim tarihi yaz okulu.',
      body: [
        'Yaz okulu; el yazması okuma atölyeleri, müze uygulamaları ve alanın önde gelen araştırmacılarının derslerinden oluşur.',
        'Başvuru takvimi ve program duyurular sayfasında yayımlanır.',
      ],
    },
  },
  'bilim-tarihi': {
    'calisma-alanlari': {
      title: 'Çalışma alanları',
      lead: 'İslam bilim tarihinin başlıca araştırma alanları.',
      kind: 'list',
      data: [
        { title: 'Astronomi', text: 'Gözlemevleri, zîcler, usturlaplar ve gök küreleri.' },
        { title: 'Matematik', text: 'Cebir, trigonometri ve sayı sistemlerinin gelişimi.' },
        { title: 'Tıp ve eczacılık', text: 'Hastaneler, cerrahi aletler ve farmakoloji.' },
        { title: 'Coğrafya ve kartografya', text: 'Haritalar, ölçümler ve seyahatnameler.' },
        { title: 'Optik ve fizik', text: 'İbnü’l-Heysem’den başlayan deneysel gelenek.' },
        { title: 'Kimya', text: 'Damıtma, laboratuvar aletleri ve maddeler bilgisi.' },
        { title: 'Mekanik ve saat teknolojisi', text: 'Otomatlar, su saatleri ve makineler.' },
        { title: 'Denizcilik', text: 'Pusula, kemal ve seyir bilgisi.' },
      ],
    },
    seminerler: {
      title: 'Seminerler',
      lead: 'İslam Bilim Tarihi tanıtım seminerleri her öğretim yılında devam ediyor.',
      body: [
        'Seminerler lise ve üniversite öğrencilerine, öğretmenlere ve bilim tarihine ilgi duyan herkese açıktır. Her oturum müze ziyaretiyle birlikte planlanır.',
        'Okul ve kurum grupları için seminer talebinizi iletişim formundan iletebilirsiniz.',
      ],
    },
    kaynaklar: {
      title: 'Kaynaklar ve bağlantılar',
      lead: 'Bilim tarihi çalışmaları için seçilmiş kaynaklar.',
      kind: 'list',
      data: [
        { title: 'Fuat Sezgin’in Arap-İslam Literatürüne Katkısı', meta: 'PDF', text: 'Vakıf yayını, indirilebilir.' },
        { title: 'Hatıralarla Fuat Sezgin', meta: 'PDF', text: 'Vakıf yayını, indirilebilir.' },
        { title: 'Frankfurt Arap-İslam Bilimleri Tarihi Enstitüsü', meta: 'Dış bağlantı', text: 'Enstitü yayınları ve koleksiyonu.' },
        { title: 'İslam Bilim ve Teknoloji Tarihi Müzesi', meta: 'Dış bağlantı', text: 'Ziyaret bilgileri.' },
      ],
    },
  },
}

export const museumCategories = ['Astronomi', 'Saat teknolojisi', 'Denizcilik', 'Geometri', 'Optik', 'Tıp', 'Kimya', 'Fizik', 'Coğrafya', 'Mimari', 'Savaş tekniği']

export const artifacts = [
  { id: 1, title: 'Usturlap', cat: 'Astronomi', era: 'Yahya b. Ebî Mansûr, 9. yy', shape: 'astrolabe' },
  { id: 2, title: 'Gök küresi', cat: 'Astronomi', era: 'Abdurrahman es-Sûfî, 10. yy', shape: 'globe' },
  { id: 3, title: 'Fil saati', cat: 'Saat teknolojisi', era: 'El-Cezerî, 1206', shape: 'clock' },
  { id: 4, title: 'Kemal', cat: 'Denizcilik', era: 'Hint Okyanusu seyrüseferi', shape: 'kamal' },
  { id: 5, title: 'Pergel takımı', cat: 'Geometri', era: 'Ebû Sehl el-Kûhî, 10. yy', shape: 'compass' },
  { id: 6, title: 'Kamera obskura', cat: 'Optik', era: 'İbnü’l-Heysem, 11. yy', shape: 'camera' },
  { id: 7, title: 'Cerrahi aletler', cat: 'Tıp', era: 'Zehrâvî, 10. yy', shape: 'scalpel' },
  { id: 8, title: 'İmbik', cat: 'Kimya', era: 'Damıtma düzeneği', shape: 'alembic' },
  { id: 9, title: 'Hassas terazi', cat: 'Fizik', era: 'El-Hâzinî, 12. yy', shape: 'balance' },
  { id: 10, title: 'Me’mûn dünya haritası', cat: 'Coğrafya', era: '9. yy', shape: 'map' },
  { id: 11, title: 'Mukarnas modeli', cat: 'Mimari', era: 'Gıyâseddin el-Kâşî', shape: 'muqarnas' },
  { id: 12, title: 'Mancınık', cat: 'Savaş tekniği', era: 'Kuşatma makinesi', shape: 'trebuchet' },
  { id: 13, title: 'Ekvatoryal halka', cat: 'Astronomi', era: 'Takiyyüddin, 1577', shape: 'armillary' },
  { id: 14, title: 'Mekanik saat', cat: 'Saat teknolojisi', era: 'Takiyyüddin, 16. yy', shape: 'clock' },
  { id: 15, title: 'Kıble pusulası', cat: 'Denizcilik', era: '14. yy', shape: 'compassrose' },
  { id: 16, title: 'Su terazisi', cat: 'Fizik', era: 'Özgül ağırlık ölçümü', shape: 'balance' },
]

export const news = [
  {
    slug: 'arap-islam-bilimler-tarihi-halkimizin-istifadesine-sunuldu',
    title: 'Fuat Sezgin’in Arap-İslam Bilimler Tarihi adlı eseri okurla buluştu',
    date: '2023-10-24',
    tag: 'Yayın',
    summary: 'Prof. Dr. Fuat Sezgin’in 17 ciltlik başyapıtının Türkçe edisyonu tamamlanarak okurların istifadesine sunuldu.',
    body: [
      'Fuat Sezgin’in ömrünü verdiği Geschichte des arabischen Schrifttums, Arap-İslam Bilimler Tarihi adıyla 17 cilt hâlinde Türkçeye kazandırıldı.',
      'Eser; Kur’an ilimleri, hadis, tarih, fıkıh, tıp, eczacılık, matematik, astronomi, kimya ve coğrafya gibi alanlarda yazılmış eserleri ve bu eserlerin dünya kütüphanelerindeki nüshalarını kayıt altına alıyor.',
    ],
  },
  {
    slug: 'islam-bilim-tarihi-seminerleri-devam-ediyor',
    title: 'İslam Bilim Tarihi Seminerleri yeni öğretim yılında da devam ediyor',
    date: '2023-09-18',
    tag: 'Eğitim',
    summary: 'Öğrenci ve öğretmenlere yönelik tanıtım seminerleri müze ziyaretleriyle birlikte sürüyor.',
    body: ['Seminerler okul grupları için randevu ile planlanıyor. Başvurular iletişim formu üzerinden alınıyor.'],
  },
  {
    slug: 'danimarkada-fuat-sezgin-konferansi',
    title: 'Vakfımızdan Danimarka’da Fuat Sezgin ve İslam bilim tarihi konferansı',
    date: '2022-10-12',
    tag: 'Konferans',
    summary: 'Kopenhag’da düzenlenen konferansta Fuat Sezgin’in bilim tarihine katkıları ele alındı.',
    body: ['Konferansa akademisyenler, öğrenciler ve Danimarka’da yaşayan Türk toplumundan çok sayıda katılımcı katıldı.'],
  },
  {
    slug: 'fsmvu-bilim-tarihi-burs-imkani',
    title: 'FSMVÜ Bilim Tarihi Bölümü’nü tercih eden öğrencilere burs imkânı',
    date: '2022-07-20',
    tag: 'Burs',
    summary: 'Bölümü tercih eden öğrenciler öğrenimleri boyunca vakıf bursundan yararlanabilecek.',
    body: ['Burs koşulları ve başvuru takvimi burs yönetmeliğinde yer alıyor.'],
  },
  {
    slug: '17-ciltlik-baseser-takdim',
    title: 'Fuat Sezgin’in 17 ciltlik başyapıtı takdim edildi',
    date: '2022-07-05',
    tag: 'Yayın',
    summary: 'Vakıf heyeti, Arap-İslam Bilimler Tarihi külliyatını ziyaret ettiği kurumlara takdim etti.',
    body: ['Ziyarette vakfın burs, yayın ve müze faaliyetleri hakkında bilgi verildi.'],
  },
]

export const stats = [
  { value: '700+', label: 'müze eseri' },
  { value: '17', label: 'ciltlik başyapıt' },
  { value: '2008', label: 'müzenin açılışı' },
]

// Ana sayfadaki büyük tanıtım slider'ı. Her slayt kendi görseli ve metniyle gelir.
export const heroSlides = [
  {
    img: '/img/b-fuat-sezgin.jpg',
    kicker: 'Prof. Dr. Fuat Sezgin’in mirası',
    title: site.tagline,
    lead: 'İslam medeniyetinin bilim ve teknoloji birikimini araştırıyor, Gülhane’deki müzemizde sergiliyor ve yeni kuşak bilim tarihçilerini yetiştiriyoruz.',
    actions: [
      { to: '/muze/eserler', label: 'Müze koleksiyonunu gez', variant: 'gold' },
      { to: '/vakif/hakkimizda', label: 'Vakfı tanıyın', variant: 'ghost' },
    ],
  },
  {
    img: '/img/hero.jpg',
    kicker: 'Usturlaptan zîce',
    title: 'Yüzyıllar süren bir bilim mirası',
    lead: 'Yüz binlerce el yazmasını tarayarak hazırlanan katalog ve yeniden üretilen aletlerle İslam bilim tarihi bugün de görünür.',
    actions: [
      { to: '/fuat-sezgin/ozgecmis', label: 'Hayatı ve eserleri', variant: 'gold' },
      { to: '/muze/sanal-tur', label: '360° sanal tur', variant: 'ghost' },
    ],
  },
  {
    img: '/img/b-muze.jpg',
    kicker: 'Gülhane Parkı’nda',
    title: '700’den fazla eser sizi bekliyor',
    lead: 'Astronomiden tıbba, denizcilikten mimariye uzanan on bir bölümde kaynak metinlerden yeniden üretilen aletleri keşfedin.',
    actions: [
      { to: '/muze/eserler', label: 'Koleksiyonu incele', variant: 'gold' },
      { to: '/iletisim', label: 'Ziyaret bilgisi', variant: 'ghost' },
    ],
  },
]

// Higgsfield ile üretilen temsili görseller. CMS gelince her kayıt kendi img alanıyla gelecek.
artifacts.forEach((a) => { a.img = `/img/a-${a.id}.jpg` })
// Haber görseli + galeri: ilk görsel kapak, geri kalanı haber detayındaki galeride gösterilir.
// Elimizdeki temsili haber görselleri 5 adet (n-1..n-5); galeri bu havuzdan döngüyle dolduruluyor.
const NEWS_IMG_COUNT = 5
news.forEach((n, i) => {
  n.img = `/img/n-${(i % NEWS_IMG_COUNT) + 1}.jpg`
  n.gallery = Array.from({ length: 3 }, (_, g) => `/img/n-${((i + g) % NEWS_IMG_COUNT) + 1}.jpg`)
})

// Admin > SEO ayarları (bundle ile doldurulur)
export const seo = { titleTemplate: '%s | İBTAV', defaultTitle: 'İslam Bilim Tarihi Araştırma Vakfı', defaultDescription: '', ogLocale: 'tr_TR' }
