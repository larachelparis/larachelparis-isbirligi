// Marka ayarları. Aynı portal kodu birden çok marka için yayınlanır; hangi markanın
// kullanılacağını Vercel'deki NEXT_PUBLIC_BRAND belirler (verilmezse mineaderm).
// Yeni marka: aşağıya bir giriş ekle, logosunu public/ altına koy.
const BRANDS = {
  mineaderm: {
    key: 'mineaderm',
    ai: true, // AI brief / isterler / senaryo / aday önerisi düğmeleri
    name: 'mineaderm',
    site: 'mineaderm.com',
    portalHost: 'isbirligi.mineaderm.com',
    email: 'info@mineaderm.com',
    logo: '/mineaderm-logo.png',
    logoW: 123, logoH: 30,
    favicon: '/favicon.png',
    themeColor: '#0b2f54',
    dat: 'mineaderm’e', gen: 'mineaderm’in', abl: 'mineaderm’den', loc: 'mineaderm’de',
    color: '#0B2F54', accent: '#1c6772', accent2: '#49A3AF',
    sector: 'Türkiye dermokozmetik cilt/saç bakım markası',
    handle: '@mineaderm',
    requestForm: 'https://mineaderm.com/pages/isbirligi-talep-sayfasi',
    mailFrom: 'mineaderm iş birliği <isbirligi@mineaderm.com>',
    // AI metinlerinde (brief, isterler, senaryo) uyulacak marka kuralları.
    aiRules: `- YASAK iddialar: "eczacı formülü / eczacı geliştirdi / eczacı imzalı" ASLA yazılmaz. Tedavi/iyileştirme vaadi yok ("akneyi tedavi eder" yerine "akne eğilimli ciltler için"). Kullanılabilir dil: dermatolog onaylı, dermokozmetik, klinik test edilmiş.
- PDRN ürünlerinde somon DNA'sı, kaynak ülke, okunuş ya da "insanda var mı" gibi bilgiler YAZILMAZ.`,
    // Form örnekleri (placeholder).
    ex: {
      product: 'Hydraglow Mist', goal: 'PDRN lansman duyurusu', note: 'mist moment vurgusu, kod: MINE15',
      title: 'PDRN Serum — Reels iş birliği', aiNote: 'lansman, indirim kodu MINE15, kış rutini',
      moment: 'kullanım anı "mist moment"',
      donts: '“eczacı formülü” gibi ifadeler kullanılmaz; “dermatolog onaylı”, “dermokozmetik” kullanılabilir.',
    },
    legal: {
      company: 'AKS Kozmetik Tarım Ürünleri Kimya Gıda Temizlik Maddeleri İnşaat Sanayi İç ve Dış Ticaret Ltd. Şti.',
      address: 'Saray Mah. 86. Cad. No:1, 06980 Kahramankazan / Ankara',
    },
  },
  larachel: {
    key: 'larachel',
    ai: false, // La Rachel: AI yok, brief/isterler/senaryo elle girilir
    name: 'La Rachel Paris',
    site: 'larachelparis.com',
    portalHost: 'isbirligi.larachelparis.com',
    email: 'adeline@larachelparis.com',
    logo: '/larachel-logo.png',
    logoW: 142, logoH: 32,
    favicon: '/larachel-favicon.png',
    themeColor: '#0f1f3d',
    dat: 'La Rachel Paris’e', gen: 'La Rachel Paris’in', abl: 'La Rachel Paris’ten', loc: 'La Rachel Paris’te',
    color: '#1E2B45', accent: '#2F6A86', accent2: '#8C939D',
    sector: 'Türkiye kozmetik, saç ve cilt bakımı ile parfüm markası',
    handle: '@larachelparis',
    requestForm: '',
    mailFrom: 'La Rachel Paris iş birliği <isbirligi@larachelparis.com>',
    aiRules: `- Tedavi/iyileştirme vaadi YOK: "saç dökülmesini durdurur / tedavi eder" yerine "dökülmeye karşı bakım desteği", "dökülme eğilimli saçlar için" gibi bakım dili kullanılır. "Kesin sonuç", "mucize", "%100", "kalıcı" gibi abartı yok.
- Ürün bilgisinde geçmeyen sertifika, test, onay ("dermatolog onaylı", "klinik test edilmiş" vb.), içerik oranı ya da süre UYDURULMAZ; ürün bilgisinde varsa (ör. %3 Procapil) aynen kullanılır.
- Parfümlerde notalar yalnız ürün bilgisinden alınır; kalıcılık için saat vaadi verilmez.
- Önce/sonra karşılaştırmasında filtre ya da düzenleme kullanılmaz; sonuçlar kişiden kişiye değişebilir denir.`,
    ex: {
      product: '%3 Procapil Saç Serumu', goal: 'dökülmeye karşı bakım rutini tanıtımı', note: 'şampuan + serum rutini, sabah/akşam kullanım anı',
      title: 'Procapil Saç Serumu — Reels iş birliği', aiNote: 'lansman, kampanya dönemi, kış saç bakımı rutini',
      moment: 'serumun saç derisine uygulanma anı',
      donts: '“saç dökülmesini durdurur / tedavi eder” gibi vaatler kullanılmaz; “dökülmeye karşı bakım desteği” kullanılabilir.',
    },
    legal: {
      company: 'La Rachel Kozmetik Sanayi ve Ticaret Ltd. Şti.',
      address: 'Dokuz Eylül Mah. 316/2. Sokak No:2/1, 35410 Gaziemir / İzmir',
    },
  },
};

const BRAND_KEY = (process.env.NEXT_PUBLIC_BRAND || '').trim().toLowerCase() || 'mineaderm';
// Tanınmayan bir değer sessizce mineaderm'e düşmesin: yanlış marka adı derlemeyi durdurur.
if (!Object.prototype.hasOwnProperty.call(BRANDS, BRAND_KEY)) throw new Error(`NEXT_PUBLIC_BRAND tanınmadı: "${process.env.NEXT_PUBLIC_BRAND}". Geçerli: ${Object.keys(BRANDS).join(', ')}`);
export const BRAND = BRANDS[BRAND_KEY];
// "mineaderm'e" / "La Rachel Paris'e" gibi ekler için kesme işaretli ad.
export const brandName = BRAND.name;

// Panel modu: 'influencer' verilirse yönetim paneli yalnız İşbirliği bölümünü gösterir
// (ör. yonetim.larachelparis.com). Verilmezse tam panel (saticipanel.com).
export const INFLUENCER_ONLY = (process.env.NEXT_PUBLIC_PANEL_MODE || '').trim().toLowerCase() === 'influencer';
// Panelde gösterilecek logo: tam panel kendi /logo.png'sini kullanır.
export const PANEL_LOGO = INFLUENCER_ONLY ? BRAND.logo : '/logo.png';
