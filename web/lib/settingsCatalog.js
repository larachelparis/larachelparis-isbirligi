// Entegrasyon ayarları kataloğu — /ayarlar sayfası ve .env üretici buradan beslenir.
// Yeni bir servis eklenince SADECE buraya alan ekle; sayfa ve .env çıktısı otomatik güncellenir.
// env: 'backend' → kök .env (Python sync script'leri) · 'vercel' → Vercel ortam değişkeni
//      'both' → ikisi de · 'none' → sadece kayıt (hesap bilgisi, .env'e yazılmaz)

export const GROUPS = [
  {
    id: 'firma',
    title: 'Firma profili',
    desc: 'Panelin kime ait olduğu. Marka adı ve alan adı; logo için web/public/logo.png dosyasını değiştirin.',
    fields: [
      { key: 'FIRM_NAME', label: 'Firma / marka adı', placeholder: 'larachelparis', env: 'none' },
      { key: 'SITE_URL', label: 'Web sitesi (SITE_URL)', placeholder: 'https://larachelparis.com', env: 'backend',
        help: 'SEO denetimi, Search Console ve Clarity script\'leri bu adresi kullanır.' },
      { key: 'FIRM_EMAIL', label: 'İletişim e-postası', placeholder: 'info@larachelparis.com', env: 'none' },
    ],
  },
  {
    id: 'supabase',
    title: 'Supabase (veritabanı)',
    desc: 'Her firma için AYRI Supabase projesi açılır, db/migrations sırayla çalıştırılır. Bu değerler panelin çalışması için Vercel + kök .env dosyasına da girilmelidir (sayfa açılabilsin diye .env öncelikli).',
    fields: [
      { key: 'SUPABASE_URL', label: 'Proje URL', placeholder: 'https://xxxx.supabase.co', env: 'backend' },
      { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', label: 'Anon (publishable) anahtar', secret: true, env: 'vercel' },
      { key: 'SUPABASE_SERVICE_ROLE_KEY', label: 'Service role anahtarı (SIR)', secret: true, env: 'both',
        help: 'Supabase paneli > Project Settings > API > service_role' },
      { key: 'TENANT_ID', label: 'Tenant ID', placeholder: 'uuid — tenants tablosundaki id', env: 'backend',
        help: 'Yeni Supabase projesinde tenants tablosuna eklenen firmanın id\'si. Sync script\'leri veriyi bu tenant\'a yazar.' },
      { key: 'ACC_SUPABASE', label: 'Supabase hesabı (e-posta / org)', placeholder: 'ör. firma@gmail.com · org: larachelparis', env: 'none' },
    ],
  },
  {
    id: 'trendyol',
    title: 'Trendyol Marketplace API',
    desc: 'Trendyol Satıcı Paneli > Hesap Bilgilerim > Entegrasyon Bilgileri. Salt-okunur kullanılır.',
    fields: [
      { key: 'TRENDYOL_SELLER_ID', label: 'Satıcı ID (Cari ID)', placeholder: '123456', env: 'both' },
      { key: 'TRENDYOL_API_KEY', label: 'API Key', secret: true, env: 'both' },
      { key: 'TRENDYOL_API_SECRET', label: 'API Secret', secret: true, env: 'both' },
    ],
  },
  {
    id: 'hepsiburada',
    title: 'Hepsiburada Marketplace API',
    desc: 'HB satıcı paneli > Entegrasyon. User-Agent zorunlu (genelde "satıcıadı_dev"). Firma HB’de satmıyorsa boş bırakın.',
    fields: [
      { key: 'HB_ENV', label: 'Ortam (sit / live)', placeholder: 'live', env: 'both' },
      { key: 'HB_MERCHANT_ID', label: 'Merchant ID', secret: true, env: 'both' },
      { key: 'HB_SECRET_KEY', label: 'Secret Key', secret: true, env: 'both' },
      { key: 'HB_USER_AGENT', label: 'User-Agent', placeholder: 'larachelparis_dev', env: 'both' },
    ],
  },
  {
    id: 'shopify',
    title: 'Shopify + Judge.me',
    desc: 'Shopify Dev Dashboard’da özel uygulama (client credentials). Judge.me yorum uygulaması kullanılıyorsa token’ları girin. Shopify yoksa boş bırakın.',
    fields: [
      { key: 'SHOPIFY_SHOP', label: 'Mağaza (xxx.myshopify.com)', placeholder: 'larachelparis.myshopify.com', env: 'backend' },
      { key: 'SHOPIFY_CLIENT_ID', label: 'Client ID', secret: true, env: 'both' },
      { key: 'SHOPIFY_CLIENT_SECRET', label: 'Client Secret', secret: true, env: 'both' },
      { key: 'JUDGEME_SHOP', label: 'Judge.me mağaza domaini', placeholder: 'xxx.myshopify.com', env: 'both' },
      { key: 'JUDGEME_PRIVATE_TOKEN', label: 'Judge.me private token', secret: true, env: 'both' },
      { key: 'JUDGEME_PUBLIC_TOKEN', label: 'Judge.me public token', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'anthropic',
    title: 'Anthropic (Claude AI)',
    desc: 'Tavsiye motoru, yorum/soru cevapları, içerik analizi. console.anthropic.com > API Keys.',
    fields: [
      { key: 'ANTHROPIC_API_KEY', label: 'API anahtarı', secret: true, env: 'both' },
    ],
  },
  {
    id: 'apify',
    title: 'Apify (web scraping)',
    desc: 'Trendyol favori sayısı + rakip taraması (abotapi Trendyol actor, TR residential proxy). console.apify.com > Settings > Integrations.',
    fields: [
      { key: 'APIFY_TOKEN', label: 'API token', secret: true, env: 'backend' },
      { key: 'ACC_APIFY', label: 'Apify hesabı (e-posta / plan)', placeholder: 'ör. firma@gmail.com · Starter plan', env: 'none' },
    ],
  },
  {
    id: 'dataforseo',
    title: 'DataForSEO (kelime hacmi)',
    desc: 'Kelime fırsatları ve SERP analizi. app.dataforseo.com > API Access.',
    fields: [
      { key: 'DATAFORSEO_LOGIN', label: 'Login (e-posta)', env: 'backend' },
      { key: 'DATAFORSEO_PASSWORD', label: 'API şifresi', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'google',
    title: 'Google (GA4 · Search Console · Merchant · CSE)',
    desc: 'GA4/GSC/Merchant servis hesabıyla çalışır: Google Cloud’da servis hesabı açın, JSON anahtarını backend/google-credentials.json olarak kaydedin ve servis hesabı e-postasını GA4 + GSC + Merchant’a "görüntüleyici" olarak ekleyin.',
    fields: [
      { key: 'GA4_PROPERTY', label: 'GA4 property ID', placeholder: 'properties/123456789', env: 'backend' },
      { key: 'GSC_SITE', label: 'Search Console site', placeholder: 'sc-domain:larachelparis.com', env: 'backend' },
      { key: 'GOOGLE_CSE_API_KEY', label: 'Custom Search API anahtarı', secret: true, env: 'backend' },
      { key: 'GOOGLE_CSE_ID', label: 'Custom Search Engine ID', env: 'backend' },
      { key: 'ACC_GOOGLE', label: 'Google hesabı / Cloud projesi', placeholder: 'ör. firma@gmail.com · proje: larachel-panel', env: 'none' },
    ],
  },
  {
    id: 'clarity',
    title: 'Microsoft Clarity (web analitiği)',
    desc: 'Isı haritası ve oturum verisi. Clarity > Settings > Data Export > Generate new API token.',
    fields: [
      { key: 'CLARITY_API_TOKEN', label: 'API token', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'meta',
    title: 'Meta / Instagram / Facebook',
    desc: 'Sosyal medya metrikleri. developers.facebook.com’da uygulama + Instagram Business hesabı bağlantısı gerekir.',
    fields: [
      { key: 'META_APP_ID', label: 'Meta App ID', env: 'backend' },
      { key: 'META_APP_SECRET', label: 'Meta App Secret', secret: true, env: 'backend' },
      { key: 'IG_BUSINESS_ID', label: 'Instagram Business ID', env: 'backend' },
      { key: 'IG_USER_TOKEN', label: 'IG kullanıcı token', secret: true, env: 'backend' },
      { key: 'IG_LONG_TOKEN', label: 'IG uzun ömürlü token', secret: true, env: 'backend' },
      { key: 'IG_PAGE_TOKEN', label: 'IG sayfa token', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'tiktok',
    title: 'TikTok',
    desc: 'developers.tiktok.com uygulaması (Display API).',
    fields: [
      { key: 'TIKTOK_USERNAME', label: 'Kullanıcı adı', placeholder: '@larachelparis', env: 'backend' },
      { key: 'TIKTOK_CLIENT_KEY', label: 'Client Key', secret: true, env: 'backend' },
      { key: 'TIKTOK_CLIENT_SECRET', label: 'Client Secret', secret: true, env: 'backend' },
      { key: 'TIKTOK_ACCESS_TOKEN', label: 'Access token', secret: true, env: 'backend' },
      { key: 'TIKTOK_REFRESH_TOKEN', label: 'Refresh token', secret: true, env: 'backend' },
      { key: 'TIKTOK_OPEN_ID', label: 'Open ID', env: 'backend' },
    ],
  },
  {
    id: 'pinterest',
    title: 'Pinterest',
    desc: 'developers.pinterest.com — üretim verisi için Standard erişim onayı gerekir. Opsiyonel.',
    fields: [
      { key: 'PINTEREST_TOKEN', label: 'Access token', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'telegram',
    title: 'Telegram (bildirimler)',
    desc: 'Günlük görev hatırlatmaları ve uyarılar. BotFather’dan yeni bot açın; webhook secret için rastgele uzun bir dize üretin.',
    fields: [
      { key: 'TELEGRAM_BOT_TOKEN', label: 'Bot token', secret: true, env: 'both' },
      { key: 'TELEGRAM_WEBHOOK_SECRET', label: 'Webhook secret', secret: true, env: 'both' },
    ],
  },
  {
    id: 'adspirer',
    title: 'Adspirer (reklam verileri)',
    desc: 'Google/Meta reklam performansı. adspirer.ai/keys. Opsiyonel.',
    fields: [
      { key: 'ADSPIRER_API_KEY', label: 'API anahtarı', secret: true, env: 'backend' },
    ],
  },
  {
    id: 'firecrawl',
    title: 'Firecrawl (web içerik çekme)',
    desc: 'SEO denetimi / rakip içerik taraması için opsiyonel. firecrawl.dev > API Keys.',
    fields: [
      { key: 'FIRECRAWL_API_KEY', label: 'API anahtarı', secret: true, env: 'backend' },
      { key: 'ACC_FIRECRAWL', label: 'Firecrawl hesabı', placeholder: 'ör. firma@gmail.com · Free plan', env: 'none' },
    ],
  },
  {
    id: 'hosting',
    title: 'Barındırma hesapları (GitHub · Vercel)',
    desc: 'Kod ve yayın nerede duruyor — kayıt amaçlı, .env’e yazılmaz. Her firma kendi GitHub + Vercel hesabında bağımsız çalışır.',
    fields: [
      { key: 'ACC_GITHUB', label: 'GitHub hesabı / repo', placeholder: 'ör. larachel-dev / larachelparis-panel (private)', env: 'none' },
      { key: 'ACC_VERCEL', label: 'Vercel hesabı / proje', placeholder: 'ör. larachel-dev · proje: larachelparis-panel', env: 'none' },
      { key: 'ACC_NOTES', label: 'Notlar', placeholder: 'ör. alan adı DNS’i nerede, kim yönetiyor…', env: 'none' },
    ],
  },
];

export const ALL_FIELDS = GROUPS.flatMap((g) => g.fields);

// Vercel'de NEXT_PUBLIC_SUPABASE_URL da gerekir (SUPABASE_URL ile aynı değer).
export function buildEnvFile(values) {
  const v = (k) => (values[k] || '').trim();
  const lines = ['# Otomatik üretildi — /ayarlar sayfası. GIZLI: commit etme (.gitignore\'lu).'];
  for (const g of GROUPS) {
    const rows = g.fields.filter((f) => (f.env === 'backend' || f.env === 'both') && v(f.key));
    if (!rows.length) continue;
    lines.push('', `# ${g.title}`);
    for (const f of rows) lines.push(`${f.key}=${v(f.key)}`);
  }
  return lines.join('\n') + '\n';
}

export function buildVercelList(values) {
  const v = (k) => (values[k] || '').trim();
  const out = [];
  if (v('SUPABASE_URL')) out.push({ key: 'NEXT_PUBLIC_SUPABASE_URL', value: v('SUPABASE_URL') });
  for (const f of ALL_FIELDS) {
    if ((f.env === 'vercel' || f.env === 'both') && v(f.key)) out.push({ key: f.key, value: v(f.key) });
  }
  return out;
}
