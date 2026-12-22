// Kanallar arası ürün eşleştirme (Shopify ↔ Trendyol ↔ Hepsiburada).
//
// NEDEN GEREKLİ (5 Ağu 2026'da tespit edildi):
// Shopify'da set/rutin ürünlerinin barkod+SKU taşıyan ESKİ sürümü ARCHIVED durumda,
// yeni SEO başlıklı ACTIVE sürümünde ise barkod/SKU alanları BOŞ. Sadece barkod/SKU ile
// eşleştirildiğinde Fiyatlandırma tablosunda 19 set ürünü üç kanalda da "satışta değil"
// görünüyor, karşılaştırma ise ölü arşiv fiyatı üzerinden yapılıyordu.
// Ayrıca 2 üründe Shopify barkodu ile Trendyol barkodu farklı (ör. 8680525350051 ↔ 8680525350358).
//
// Çözüm: (1) aynı başlığın arşiv ikizinden kimliği devral, arşiv satırını tablodan düşür,
//         (2) barkod/SKU tutmazsa normalleştirilmiş başlıkla yedek eşleşme yap.
// Salt-okunur: hiçbir kanala yazma yapılmaz, sadece panel içi eşleştirme.

const temiz = (v) => {
  const s = (v == null ? '' : String(v)).trim();
  return s && s !== 'None' && s !== 'null' ? s : null;
};

/**
 * Başlığı eşleştirme anahtarına çevirir.
 * - "/" ve "–" sonrası (varyant/SEO kuyruğu) atılır
 * - Ș (U+0218, Trendyol'da geçiyor) → ş, Ț → t
 * - İ / I / ı tek harfe indirgenir (kanallar arasında tutarsız kullanılıyor)
 */
export function baslikAnahtar(s) {
  return String(s || '')
    .split('/')[0]
    .split('–')[0]
    .split(' - ')[0]
    .replace(/[Șș]/g, 'ş')
    .replace(/[Țț]/g, 't')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/[^a-zçğıöşü0-9]/g, '');
}

/**
 * Aynı ürünün Shopify'daki arşiv + aktif ikizlerini tek satıra indirger.
 * Kimlik (sku/barkod) arşiv ikizden devralınır; gösterilen fiyat/stok AKTİF satırdan gelir.
 * Grup içinde birden fazla ACTIVE varsa dokunulmaz (farklı ürünler olabilir).
 */
export function shopifyBirlestir(shop) {
  const grup = new Map();
  for (const s of shop || []) {
    const k = baslikAnahtar(s.title);
    if (!grup.has(k)) grup.set(k, []);
    grup.get(k).push(s);
  }
  const out = [];
  for (const [, g] of grup) {
    const aktifler = g.filter((x) => x.status === 'ACTIVE');
    if (g.length === 1 || aktifler.length !== 1) {
      for (const s of g) out.push({ ...s, sku: temiz(s.sku), barcode: temiz(s.barcode) });
      continue;
    }
    const aktif = aktifler[0];
    const kimlikli = g.find((x) => x !== aktif && (temiz(x.sku) || temiz(x.barcode)));
    out.push({
      ...aktif,
      sku: temiz(aktif.sku) || temiz(kimlikli?.sku),
      barcode: temiz(aktif.barcode) || temiz(kimlikli?.barcode),
      arsivIkiz: !temiz(aktif.sku) && !temiz(aktif.barcode) && !!kimlikli,
    });
    // Arşiv ikiz tabloya alınmaz: ölü fiyatıyla karşılaştırmayı bozuyordu.
  }
  return out;
}

/**
 * Üç kanalı eşleştirir.
 * @returns {{rows: Array<{key, title, sku, barcode, shop, ty, hb, esles: {ty, hb}}>}}
 *   esles.ty / esles.hb: 'barkod' | 'sku' | 'baslik' | null — eşleşmenin nasıl kurulduğu.
 */
export function fiyatEslestir({ shop, ty, hb }) {
  const shopRows = shopifyBirlestir(shop);

  const tyBc = new Map(), tyAd = new Map();
  for (const p of ty || []) {
    const b = temiz(p.barcode); if (b) tyBc.set(b, p);
    const k = baslikAnahtar(p.title); if (k && !tyAd.has(k)) tyAd.set(k, p);
  }
  // HB'de merchant_sku çoğu üründe barkodun kendisidir — barkodla da denenir.
  const hbSku = new Map(), hbAd = new Map();
  for (const l of hb || []) {
    const s = temiz(l.merchant_sku); if (s) hbSku.set(s, l);
    const k = baslikAnahtar(l.title); if (k && !hbAd.has(k)) hbAd.set(k, l);
  }

  const kullTy = new Set(), kullHb = new Set();
  const rows = [];

  // ACTIVE satırlar önce işlenir: aynı pazaryeri ürününü hem arşiv satırı (barkodla) hem
  // aktif satır (adla) sahiplenip tabloyu ikizleyebiliyordu. Sahiplenen ilk gelen olsun.
  const sirali = [...shopRows].sort((a, b) =>
    (a.status === 'ACTIVE' ? 0 : 1) - (b.status === 'ACTIVE' ? 0 : 1));

  for (const s of sirali) {
    const bc = temiz(s.barcode), sku = temiz(s.sku), ad = baslikAnahtar(s.title);
    const bosTy = (p) => p && !kullTy.has(temiz(p.barcode));
    const bosHb = (l) => l && !kullHb.has(temiz(l.merchant_sku));

    let t = null, tNasil = null;
    if (bc && bosTy(tyBc.get(bc))) { t = tyBc.get(bc); tNasil = 'barkod'; }
    else if (ad && bosTy(tyAd.get(ad))) { t = tyAd.get(ad); tNasil = 'baslik'; }

    let h = null, hNasil = null;
    if (sku && bosHb(hbSku.get(sku))) { h = hbSku.get(sku); hNasil = 'sku'; }
    else if (bc && bosHb(hbSku.get(bc))) { h = hbSku.get(bc); hNasil = 'barkod'; }
    else if (ad && bosHb(hbAd.get(ad))) { h = hbAd.get(ad); hNasil = 'baslik'; }

    if (t) kullTy.add(temiz(t.barcode));
    if (h) kullHb.add(temiz(h.merchant_sku));

    // Arşivlenmiş Shopify ürününün hiçbir pazaryeri karşılığı kalmadıysa tabloya alınmaz:
    // ölü fiyatıyla sadece gürültü yapıyor (genelde ACTIVE bir sürümü zaten listede).
    if (s.status !== 'ACTIVE' && !t && !h) continue;

    rows.push({
      key: sku || bc || (t && temiz(t.barcode)) || (h && temiz(h.merchant_sku)) || null,
      title: s.title, sku, barcode: bc, shop: s, ty: t, hb: h,
      esles: { ty: tNasil, hb: hNasil },
    });
  }

  // Sadece Trendyol'da olanlar — aynı başlıkla bir HB listelemesi varsa onunla birleşir
  for (const p of ty || []) {
    const bc = temiz(p.barcode);
    if (!bc || kullTy.has(bc)) continue;
    const ad = baslikAnahtar(p.title);
    let h = ad ? hbAd.get(ad) : null;
    if (!h) h = hbSku.get(bc) || null;
    const hs = h ? temiz(h.merchant_sku) : null;
    if (h && (!hs || kullHb.has(hs))) h = null;   // başka satıra bağlanmışsa tekrar kullanma
    if (h) kullHb.add(hs);
    rows.push({ key: bc, title: p.title, sku: hs, barcode: bc, shop: null, ty: p, hb: h,
      esles: { ty: 'barkod', hb: h ? (hs === bc ? 'barkod' : 'baslik') : null } });
  }

  // Sadece Hepsiburada'da olanlar
  for (const l of hb || []) {
    const sku = temiz(l.merchant_sku);
    if (!sku || kullHb.has(sku)) continue;
    rows.push({ key: sku, title: l.title || `SKU ${sku}`, sku, barcode: temiz(l.barcode),
      shop: null, ty: null, hb: l, esles: { ty: null, hb: 'sku' } });
  }

  return { rows };
}
