// Influencer başvurusu → Shopify siparişi: saf (yan etkisiz) yardımcılar.
// Ağ çağrısı yok; hem sunucu aksiyonu hem kuru çalıştırma betiği aynı kodu kullanır.

// Shopify'ın Türkiye il kodları (country-service: TR-01 … TR-81).
export const TR_PROVINCES = [
  ['TR-01', 'Adana'], ['TR-02', 'Adıyaman'], ['TR-03', 'Afyonkarahisar'], ['TR-04', 'Ağrı'], ['TR-68', 'Aksaray'],
  ['TR-05', 'Amasya'], ['TR-06', 'Ankara'], ['TR-07', 'Antalya'], ['TR-75', 'Ardahan'], ['TR-08', 'Artvin'],
  ['TR-09', 'Aydın'], ['TR-10', 'Balıkesir'], ['TR-74', 'Bartın'], ['TR-72', 'Batman'], ['TR-69', 'Bayburt'],
  ['TR-11', 'Bilecik'], ['TR-12', 'Bingöl'], ['TR-13', 'Bitlis'], ['TR-14', 'Bolu'], ['TR-15', 'Burdur'],
  ['TR-16', 'Bursa'], ['TR-17', 'Çanakkale'], ['TR-18', 'Çankırı'], ['TR-19', 'Çorum'], ['TR-20', 'Denizli'],
  ['TR-21', 'Diyarbakır'], ['TR-81', 'Düzce'], ['TR-22', 'Edirne'], ['TR-23', 'Elazığ'], ['TR-24', 'Erzincan'],
  ['TR-25', 'Erzurum'], ['TR-26', 'Eskişehir'], ['TR-27', 'Gaziantep'], ['TR-28', 'Giresun'], ['TR-29', 'Gümüşhane'],
  ['TR-30', 'Hakkari'], ['TR-31', 'Hatay'], ['TR-76', 'Iğdır'], ['TR-32', 'Isparta'], ['TR-34', 'İstanbul'],
  ['TR-35', 'İzmir'], ['TR-46', 'Kahramanmaraş'], ['TR-78', 'Karabük'], ['TR-70', 'Karaman'], ['TR-36', 'Kars'],
  ['TR-37', 'Kastamonu'], ['TR-38', 'Kayseri'], ['TR-79', 'Kilis'], ['TR-71', 'Kırıkkale'], ['TR-39', 'Kırklareli'],
  ['TR-40', 'Kırşehir'], ['TR-41', 'Kocaeli'], ['TR-42', 'Konya'], ['TR-43', 'Kütahya'], ['TR-44', 'Malatya'],
  ['TR-45', 'Manisa'], ['TR-47', 'Mardin'], ['TR-33', 'Mersin'], ['TR-48', 'Muğla'], ['TR-49', 'Muş'],
  ['TR-50', 'Nevşehir'], ['TR-51', 'Niğde'], ['TR-52', 'Ordu'], ['TR-80', 'Osmaniye'], ['TR-53', 'Rize'],
  ['TR-54', 'Sakarya'], ['TR-55', 'Samsun'], ['TR-63', 'Şanlıurfa'], ['TR-56', 'Siirt'], ['TR-57', 'Sinop'],
  ['TR-73', 'Şırnak'], ['TR-58', 'Sivas'], ['TR-59', 'Tekirdağ'], ['TR-60', 'Tokat'], ['TR-61', 'Trabzon'],
  ['TR-62', 'Tunceli'], ['TR-64', 'Uşak'], ['TR-65', 'Van'], ['TR-77', 'Yalova'], ['TR-66', 'Yozgat'],
  ['TR-67', 'Zonguldak'],
];
const ALIASES = { afyon: 'TR-03', urfa: 'TR-63', maras: 'TR-46', antep: 'TR-27', izmit: 'TR-41', adapazari: 'TR-54', icel: 'TR-33' };

// Türkçe harfleri sadeleştirir: "İSTANBUL" / "istanbul" / "Istanbul" → "istanbul".
export function fold(s) {
  return String(s || '')
    .replace(/[İIı]/g, 'i').toLowerCase()
    .replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[âà]/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/[̀-ͯ]/g, '');
}
const BY_FOLD = Object.fromEntries(TR_PROVINCES.map(([code, name]) => [fold(name), code]));
export const provinceName = (code) => (TR_PROVINCES.find(([c]) => c === code) || [])[1] || null;

export function provinceCodeOf(text) {
  const f = fold(text).replace(/\(il\)|\bili\b/g, '').trim();
  return BY_FOLD[f] || ALIASES[f] || null;
}

// Serbest metin adresten il/ilçe tahmini: metindeki SON il adı esas alınır
// ("… Kadıköy/İstanbul"); ilçe, o il adından hemen önceki kelimedir.
export function guessFromAddress(address) {
  const words = String(address || '').split(/[^\p{L}]+/u).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i -= 1) {
    const code = provinceCodeOf(words[i]);
    if (code) {
      const prev = words[i - 1];
      const skip = ['mah', 'mahallesi', 'sok', 'sokak', 'cad', 'caddesi', 'no', 'daire', 'kat', 'apt', 'merkez'];
      const district = prev && prev.length > 2 && !skip.includes(fold(prev)) && !provinceCodeOf(prev) ? prev : null;
      return { province_code: code, district };
    }
  }
  return { province_code: null, district: null };
}

// 0532… / 532… / 90532… / +90 532… → +90532…; çözülemezse null.
export function normalizePhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let d = s.replace(/\D/g, '');
  if (s.startsWith('+') && !d.startsWith('90')) return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  if (d.startsWith('0090')) d = d.slice(4);
  else if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  else if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return d.length === 10 && !d.startsWith('0') ? `+90${d}` : null;
}

export function splitName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { first_name: parts[0] || '', last_name: '' };
  return { first_name: parts.slice(0, -1).join(' '), last_name: parts[parts.length - 1] };
}

const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

// Başvurudaki adres/telefon anlık görüntüsünden teslimat alanları. `guessed`: il/ilçe
// influencer kaydındaki alanlardan değil adres metninden tahmin edildiyse true.
export function defaultShipping({ app, influencer }) {
  const address = app.address_snapshot || influencer.address || '';
  const fromCity = provinceCodeOf(influencer.city);
  const g = fromCity ? { province_code: fromCity, district: null } : guessFromAddress(address);
  return {
    ...splitName(influencer.full_name),
    address1: clean(address, 255),
    district: clean(influencer.district || g.district || '', 80),
    province_code: g.province_code || '',
    zip: (String(address).match(/\b\d{5}\b/) || [''])[0],
    phone: app.phone_snapshot || influencer.phone || '',
    guessed: !fromCity && !!g.province_code,
  };
}

export function sanitizeShipping(s) {
  return {
    first_name: clean(s?.first_name, 60),
    last_name: clean(s?.last_name, 60),
    address1: clean(s?.address1, 255),
    district: clean(s?.district, 80),
    province_code: TR_PROVINCES.some(([c]) => c === s?.province_code) ? s.province_code : '',
    zip: clean(s?.zip, 10),
    phone: clean(s?.phone, 30),
  };
}

export function orderNote({ app, campaign, influencer }) {
  const handles = [influencer.ig_handle && `IG ${influencer.ig_handle}`, influencer.tt_handle && `TikTok ${influencer.tt_handle}`].filter(Boolean).join(' · ');
  return [
    'Influencer paketi',
    `Proje: ${campaign.title} (#${campaign.id})`,
    influencer.full_name,
    handles || null,
    `Başvuru #${app.id}`,
    campaign.collab_type === 'paid' ? 'Ücretli iş birliği' : 'Ürün karşılığı iş birliği',
    'Ücretsiz gönderim — tahsilat yok',
  ].filter(Boolean).join(' · ');
}

export const orderTags = ({ app, campaign }) => ['influencer', 'isbirligi', `proje-${campaign.id}`, `basvuru-${app.id}`];

// Proje ürünleri + Shopify'daki güncel varyant durumu → satırlar, hatalar, uyarılar.
// variantMap: { [variant_id]: { title, variant_title, sku, price, stock, tracked, oversell, status } | null }
export function resolveLines({ campaign, variantMap }) {
  const errors = [];
  const warnings = [];
  const lines = [];
  const products = Array.isArray(campaign.products) ? campaign.products : [];
  if (!products.length) errors.push('Projede gönderilecek ürün seçilmemiş. Projeyi düzenleyip ürün ekle.');
  const unlinked = products.filter((p) => !p.variant_id).map((p) => p.title);
  // Aynı varyant birden çok kez gelirse (ör. iki sette aynı ürün) adetler birleşir.
  const add = (v) => {
    const cur = lines.find((l) => l.variant_id === v.variant_id);
    if (cur) { cur.qty += v.qty; if (v.bundle && !cur.bundle) cur.bundle = v.bundle; return; }
    lines.push({ variant_id: v.variant_id, title: v.title, variant_title: v.variant_title, sku: v.sku, qty: v.qty, price: v.price, stock: v.stock, tracked: v.tracked, oversell: !!v.oversell, bundle: v.bundle || null });
  };
  if (unlinked.length) errors.push(`Şu ürünler Shopify ürününe bağlı değil (eski kayıt): ${unlinked.join(', ')}. Projeyi düzenleyip ürünleri yeniden seç.`);
  for (const p of products.filter((x) => x.variant_id)) {
    const v = variantMap[p.variant_id];
    const qty = Math.max(1, Number(p.qty) || 1);
    const label = `${p.title}${p.variant_title ? ` — ${p.variant_title}` : ''}`;
    if (!v) {
      errors.push(`“${label}” Shopify'da bulunamadı (varyant silinmiş olabilir). Projeyi düzenleyip ürünü yeniden seç.`);
      continue;
    }
    if (v.status && v.status !== 'ACTIVE') warnings.push(`“${label}” Shopify'da yayında değil (${v.status}).`);
    // Set/paket: Shopify set varyantını siparişe kabul etmez → içindeki ürünler ayrı satır olur.
    if (v.components?.length) {
      warnings.push(`“${label}” bir set: siparişe içindeki ${v.components.length} ürün ayrı satırlar olarak eklenecek.`);
      for (const c of v.components) add({ ...c, qty: c.quantity * qty, bundle: label });
      continue;
    }
    if (v.requires_components) {
      errors.push(`“${label}” bir set ama içindeki ürünler Shopify'dan okunamadı. Projede setin yerine içindeki ürünleri tek tek seç.`);
      continue;
    }
    add({ ...v, title: v.title || p.title, qty });
  }
  for (const l of lines) l.short = l.tracked !== false && l.stock != null && l.stock < l.qty;
  return { lines, errors, warnings };
}

export function validateShipping(s, email) {
  const errors = [];
  const warnings = [];
  if (!s.first_name) errors.push('Alıcı adı boş.');
  if (!s.last_name) errors.push('Alıcı soyadı boş (kargo firmaları ad ve soyad ister).');
  if (s.address1.length < 10) errors.push('Adres eksik: başvuruda açık adres yok ya da çok kısa. Önizlemede düzeltebilirsin.');
  if (!s.province_code) errors.push('İl çözülemedi: adresten il adı okunamadı. Önizlemede ili seç.');
  if (!s.district) errors.push('İlçe boş. Önizlemede ilçeyi yaz.');
  const phone = normalizePhone(s.phone);
  if (!s.phone) errors.push('Telefon yok (kargo için gerekli).');
  else if (!phone) errors.push(`Telefon numarası çözülemedi: “${s.phone}”. Önizlemede 05xx xxx xx xx biçiminde düzelt.`);
  if (!email) warnings.push('E-posta adresi yok: sipariş Shopify’da bir müşteri kaydına bağlanmaz.');
  return { errors, warnings, phone };
}

function mailingAddress(s, phone) {
  return {
    firstName: s.first_name,
    lastName: s.last_name,
    address1: s.address1,
    city: s.district,                 // Shopify TR adres biçiminde "Şehir" alanı ilçeyi taşır
    provinceCode: s.province_code,    // TR-34 gibi
    countryCode: 'TR',
    ...(s.zip ? { zip: s.zip } : {}),
    ...(phone ? { phone } : {}),
  };
}

const money = (n, currency) => ({ amount: Number(n || 0).toFixed(2), currencyCode: currency });

const M_DRAFT = `mutation InfluencerTaslakSiparis($input: DraftOrderInput!) {
  draftOrderCreate(input: $input) {
    draftOrder { id name status totalPriceSet { shopMoney { amount currencyCode } } }
    userErrors { field message }
  }
}`;

const M_ORDER = `mutation InfluencerSiparis($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
  orderCreate(order: $order, options: $options) {
    order { id name displayFinancialStatus totalPriceSet { shopMoney { amount currencyCode } } }
    userErrors { field message }
  }
}`;

// mode 'draft': Shopify'da TASLAK sipariş — stok düşmez, kargo akışına girmez, e-posta gitmez.
// mode 'order': doğrudan GERÇEK sipariş (ödendi, 0 TL) — stok düşer; sendReceipt/sendFulfillmentReceipt
// kapalı olduğundan Shopify müşteriye sipariş e-postası göndermez.
export function buildOrderCall({ mode, app, campaign, influencer, shipping, phone, lines, currency = 'TRY', allowOversell = false }) {
  const address = mailingAddress(shipping, phone);
  const note = orderNote({ app, campaign, influencer });
  const tags = orderTags({ app, campaign });
  const attrs = [
    { key: 'Proje', value: `${campaign.title} (#${campaign.id})` },
    { key: 'Başvuru', value: `#${app.id}` },
    ...(influencer.ig_handle ? [{ key: 'Instagram', value: String(influencer.ig_handle) }] : []),
    ...(influencer.tt_handle ? [{ key: 'TikTok', value: String(influencer.tt_handle) }] : []),
  ];
  const email = influencer.email ? String(influencer.email).trim().toLowerCase() : null;

  if (mode === 'order') {
    return {
      mutation: 'orderCreate',
      query: M_ORDER,
      variables: {
        order: {
          ...(email ? { email } : {}),
          note,
          tags,
          customAttributes: attrs,
          currency,
          financialStatus: 'PAID',
          lineItems: lines.map((l) => ({ variantId: l.variant_id, quantity: l.qty, requiresShipping: true, priceSet: { shopMoney: money(l.price, currency) } })),
          discountCode: { itemPercentageDiscountCode: { code: 'INFLUENCER', percentage: 100 } },
          shippingLines: [{ title: 'Influencer gönderimi (ücretsiz)', priceSet: { shopMoney: money(0, currency) } }],
          shippingAddress: address,
          billingAddress: address,
        },
        options: {
          sendReceipt: false,
          sendFulfillmentReceipt: false,
          inventoryBehaviour: allowOversell ? 'DECREMENT_IGNORING_POLICY' : 'DECREMENT_OBEYING_POLICY',
        },
      },
    };
  }
  return {
    mutation: 'draftOrderCreate',
    query: M_DRAFT,
    variables: {
      input: {
        ...(email ? { email } : {}),
        note,
        tags,
        customAttributes: attrs,
        lineItems: lines.map((l) => ({ variantId: l.variant_id, quantity: l.qty })),
        appliedDiscount: { title: 'Influencer paketi', description: `Proje #${campaign.id}`, valueType: 'PERCENTAGE', value: 100 },
        shippingLine: { title: 'Influencer gönderimi (ücretsiz)', priceWithCurrency: money(0, currency) },
        shippingAddress: address,
        billingAddress: address,
        visibleToCustomer: false,
      },
    },
  };
}

export const REQUIRED_SCOPE = { draft: 'write_draft_orders', order: 'write_orders' };
// Onaydan sonraki durumlarda sipariş açılabilir.
export const ORDERABLE = ['approved', 'shipped', 'delivered', 'content_submitted', 'revision', 'content_approved', 'published', 'completed'];
