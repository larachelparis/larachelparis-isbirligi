import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';
import PriceAnalysis from './PriceAnalysis';

export const dynamic = 'force-dynamic';

const iso = (d) => d.toISOString().slice(0, 10);

export default async function FiyatAnaliz() {
  const supabase = createClient();
  const since = new Date(); since.setDate(since.getDate() - 90);
  // Supabase yanıtı 1000 satırda keser; 90 gün × 80 ürün ≈ 3700 satır. Sayfalamasız çekim
  // sadece en eski ~2 ayı getiriyor, son 30 güne satır düşmeyince sayfa bomboş kalıyordu.
  const pmd = [];
  for (let i = 0; ; i += 1000) {
    const { data: parca } = await supabase.from('product_metrics_daily')
      .select('product_id,date,price,price_source,sales_qty,revenue').gte('date', iso(since))
      .order('date', { ascending: true }).order('product_id', { ascending: true })
      .range(i, i + 999);
    pmd.push(...(parca || []));
    if (!parca || parca.length < 1000) break;
  }
  const { data: prods } = await supabase.from('products').select('id,title,sale_price,ty_visible_price,list_price,on_sale');

  const series = {};
  for (const r of (pmd || [])) (series[r.product_id] ||= []).push(r);
  const priceDays = new Set((pmd || []).filter((r) => r.price != null).map((r) => r.date)).size;
  // Fiyat kaydinin hangi yontemle alindigi. 'sale_price' = eski/yaniltici (musterinin
  // gormedigi fiyat, ort. %26 yuksek), 'visible' = priceSeenByCustomer (dogru).
  const eskiGun = new Set((pmd || []).filter((r) => r.price != null && r.price_source !== 'visible').map((r) => r.date)).size;
  const yeniGun = new Set((pmd || []).filter((r) => r.price_source === 'visible').map((r) => r.date)).size;

  const c30 = new Date(); c30.setDate(c30.getDate() - 30); const cut30 = iso(c30);
  const c45 = new Date(); c45.setDate(c45.getDate() - 44);

  const rows = (prods || []).map((p) => {
    const s = series[p.id] || [];
    const umap = {};
    for (const r of s) umap[r.date] = (umap[r.date] || 0) + (r.sales_qty || 0);
    const units30 = s.filter((r) => r.date >= cut30).reduce((a, r) => a + (r.sales_qty || 0), 0);
    const rev30 = s.filter((r) => r.date >= cut30).reduce((a, r) => a + Number(r.revenue || 0), 0);

    // son 45 gün — takvim doldurulmuş adet + tarih dizisi
    const spark = []; const sparkDates = [];
    for (let k = 0; k < 45; k++) { const dd = new Date(c45); dd.setDate(dd.getDate() + k); const ds = iso(dd); spark.push(umap[ds] || 0); sparkDates.push(ds); }

    // fiyat değişim olayları + etki (±7 gün ort. adet)
    const avg = (center, a, b) => { const c = new Date(center); let sum = 0, n = 0; for (let k = a; k <= b; k++) { const dd = new Date(c); dd.setDate(dd.getDate() + k); sum += umap[iso(dd)] || 0; n++; } return n ? sum / n : 0; };
    const changes = [];
    let last = null, lastSrc = null;
    for (const r of s) {
      // 0/negatif fiyat = "satışta değil" (Trendyol satışta olmayan ilana 0 döner).
      // Fiyat sayma; yoksa 490 -> 0 -> 405 gibi sahte %100 indirim/zam olayları üretir.
      if (r.price != null && Number(r.price) > 0) {
        const pr = Number(r.price);
        // Olcum yontemi degistiginde (sale_price -> visible) fiyat "dusmus" gibi gorunur;
        // bu gercek bir zam/indirim degil, o gecisi degisim SAYMA.
        if (lastSrc != null && r.price_source !== lastSrc) { last = pr; lastSrc = r.price_source; continue; }
        if (last != null && pr !== last) {
          const before = avg(r.date, -7, -1), after = avg(r.date, 0, 6);
          changes.push({ date: r.date, from: last, to: pr, before: +before.toFixed(1), after: +after.toFixed(1), impact: before > 0 ? Math.round((after - before) / before * 100) : null });
        }
        last = pr; lastSrc = r.price_source;
      }
    }
    const bestImpact = changes.reduce((m, c) => (c.impact != null && Math.abs(c.impact) > Math.abs(m) ? c.impact : m), 0);
    return { id: p.id, title: p.title, price: p.ty_visible_price ?? p.sale_price, list_price: p.list_price, on_sale: p.on_sale, units30, rev30: Math.round(rev30), spark, sparkDates, changes, bestImpact };
  }).filter((r) => r.units30 > 0 || r.changes.length > 0);

  return (
    <>
      <h1 className="h1">Fiyat–Satış Analizi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Fiyat değişimlerinin satışa etkisi. Her ürünün günlük fiyatı ve satışı izlenir; fiyat değişince öncesi/sonrası günlük ortalama adet karşılaştırılır.
        {priceDays <= 1
          ? <> <b style={{ color: '#b45309' }}>Günlük fiyat kaydı yeni başladı</b> — değişim/etki analizi için birkaç hafta veri birikmesi gerekir. Şimdilik satış trendleri görünür.</>
          : <> Fiyat geçmişi <b>{priceDays} gündür</b> kaydediliyor.</>}
      </p>
      {eskiGun > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
            ⚠ <b>{eskiGun} günlük eski fiyat kaydı güvenilmez.</b> O kayıtlar Trendyol API'sinin{' '}
            <code>salePrice</code> alanından yazılmıştı; bu alan kampanya indirimini içermediği için
            müşterinin gördüğü fiyattan <b>ortalama %26 yüksek</b>. 8 Eylül 2026'dan itibaren fiyat,
            v2 API'nin <code>priceSeenByCustomer</code> (müşterinin gördüğü) değerinden kaydediliyor
            {yeniGun > 0 ? <> — şu ana kadar <b>{yeniGun} gün</b></> : null}.
            Yöntem değişimi sahte bir “fiyat düşüşü” üretmesin diye geçiş günü değişim sayılmaz;
            eski dönem fiyat karşılaştırmalarını temkinli oku.
          </p>
        </div>
      )}
      <PriceAnalysis rows={rows} priceDays={priceDays} />
    </>
  );
}
