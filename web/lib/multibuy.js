// Çoklu alım (aynı üründen tek siparişte 2+ adet) hesabı.
// Kaynak: hb_order_items — adet damgası olan tek kanal (Trendyol/Shopify API'leri
// kalem bazlı adet vermiyor). /coklu-alim modülü ve /funnel özet satırı bunu kullanır.

// 10'dan az siparişli ürünlerde oran yanıltıcı (5 siparişte 1 çoklu = %20 görünür).
export const GUVENILIR = 10;

export const kampanyaOnerisi = (r) =>
  r.siparis < GUVENILIR ? 'Az veri'
    : r.coklu_oran >= 30 && r.max_adet >= 3 ? '3 al 2 öde'
    : r.coklu_oran >= 20 ? '2 al, 2.’de indirim'
    : r.coklu_oran >= 10 ? '2’li paket dene'
    : 'Tekli ağırlıklı';

export async function getMultibuy(supabase) {
  // Ürün bazlı: RPC (product_multibuy) varsa onu kullan, yoksa kalemlerden hesapla.
  let rows = [];
  const { data: rpcRows, error } = await supabase.rpc('product_multibuy');
  let kaynak = 'rpc';
  if (!error && rpcRows?.length) {
    rows = rpcRows;
  } else {
    kaynak = 'fallback';
    const { data: items } = await supabase.from('hb_order_items')
      .select('title,hb_sku,quantity').not('quantity', 'is', null).limit(5000);
    // Gruplama hb_sku ile: HB listeleme başlığı zamanla değiştiği için başlığa göre gruplamak
    // aynı ürünü birden fazla satıra bölüyordu. Gösterilecek ad = en açıklayıcı (en uzun) başlık.
    const grup = new Map();
    for (const it of items || []) {
      const k = it.hb_sku || it.title || '—';
      if (!grup.has(k)) grup.set(k, { q: [], ad: '' });
      const g = grup.get(k);
      g.q.push(Number(it.quantity));
      if ((it.title || '').length > g.ad.length) g.ad = it.title || '';
    }
    rows = [...grup.entries()].filter(([, g]) => g.q.length >= 3).map(([sku, g]) => {
      const q = g.q;
      const coklu = q.filter((x) => x >= 2).length;
      return {
        urun: g.ad || sku, hb_sku: sku, siparis: q.length, coklu,
        coklu_oran: Math.round((coklu / q.length) * 100),
        ort_adet: Math.round((q.reduce((s, x) => s + x, 0) / q.length) * 100) / 100,
        max_adet: Math.max(...q),
        toplam_adet: q.reduce((s, x) => s + x, 0),
      };
    });
  }

  // Adet dağılımı + genel oran: her zaman tüm kalemlerden (RPC yalnız 3+ siparişli ürünleri verir)
  const { data: tum } = await supabase.from('hb_order_items')
    .select('quantity').not('quantity', 'is', null).limit(5000);
  const adetler = (tum || []).map((r) => Number(r.quantity));
  const dagilim = { tek: 0, iki: 0, ucArti: 0 };
  for (const q of adetler) {
    if (q >= 3) dagilim.ucArti++; else if (q === 2) dagilim.iki++; else dagilim.tek++;
  }
  const toplamKalem = adetler.length;
  const cokluKalem = dagilim.iki + dagilim.ucArti;
  const genelOran = toplamKalem ? Math.round((cokluKalem / toplamKalem) * 1000) / 10 : 0;
  const ortAdet = toplamKalem
    ? Math.round((adetler.reduce((s, x) => s + x, 0) / toplamKalem) * 100) / 100 : 0;

  // Güvenilir örneklem üste, sonra orana göre
  const sirali = [...rows].sort((a, b) =>
    (b.siparis >= GUVENILIR) - (a.siparis >= GUVENILIR)
    || b.coklu_oran - a.coklu_oran || b.siparis - a.siparis);

  // Test adayı: çoklu alımın FİİLEN en çok gerçekleştiği ürün (oran × hacim).
  // Yalnız orana bakmak 10 siparişteki %10'u, 64 siparişteki %9'un önüne koyar.
  const testAday = rows.filter((r) => r.siparis >= GUVENILIR)
    .sort((a, b) => b.coklu - a.coklu || b.coklu_oran - a.coklu_oran)[0] || null;

  return { rows: sirali, kaynak, dagilim, toplamKalem, cokluKalem, genelOran, ortAdet, testAday,
           maxAdet: adetler.length ? Math.max(...adetler) : 0 };
}
