import { createClient } from '../../../lib/supabase/server';
import { tl } from '../../../lib/ui';
import EqualizeTable from './EqualizeTable';
import { fiyatEslestir } from '../../../lib/urunEslesme';

export const dynamic = 'force-dynamic';

const n = (v) => (v == null ? null : Number(v));
const TOL = 0.02; // %2'den küçük farkı eşitleme (gürültü)

export default async function Esitle({ searchParams }) {
  const ref = ['web', 'min', 'max'].includes(searchParams?.ref) ? searchParams.ref : 'web';
  const supabase = createClient();
  const [{ data: shop }, { data: ty }, { data: hb }, { data: log }] = await Promise.all([
    supabase.from('shopify_catalog').select('sku,barcode,title,price,status'),
    supabase.from('products').select('barcode,title,sale_price,ty_buybox_price,ty_buybox_order,ty_our_price'),
    supabase.from('hb_listings').select('merchant_sku,title,price,is_salable'),
    supabase.from('price_sync_log').select('*').order('applied_at', { ascending: false }).limit(15),
  ]);

  // Eşleştirme Fiyatlandırma sayfasıyla aynı modülden — barkod → SKU → ürün adı yedeği.
  const { rows: eslesen } = fiyatEslestir({ shop, ty, hb });

  const rows = [];
  for (const e of eslesen) {
    const s = e.shop;
    const key = e.key;
    if (!s || !key || s.status !== 'ACTIVE') continue;
    const web = n(s.price);
    const t = e.ty, h = e.hb;
    const tyVis = t ? (n(t.ty_our_price) ?? (t.ty_buybox_order === 1 ? n(t.ty_buybox_price) : null)) : null;
    const hbVis = h ? n(h.price) : null;
    if (!(t || h) || web == null) continue;

    const all = [web, tyVis, hbVis].filter((v) => v != null && v > 0);
    if (all.length < 2) continue;
    const target = ref === 'web' ? web : ref === 'min' ? Math.min(...all) : Math.max(...all);
    if (!(target > 0)) continue;

    const row = { key, title: (s.title || key).split('/')[0].trim(), target: Number(target.toFixed(2)), web };

    // Trendyol: yazacağımız LİSTE fiyatı = hedef / kampanya oranı.
    // Oran = BİZİM görünen fiyatımız / liste fiyatımız (buybox rakibinkiyle değil!).
    if (t && tyVis != null && Math.abs(tyVis - target) / target > TOL) {
      const sale = n(t.sale_price);
      const ratio = sale > 0 && tyVis > 0 ? tyVis / sale : null;
      const ok = ratio != null && ratio > 0.05 && ratio <= 1.5;
      row.trendyol = { current: tyVis, canApply: ok, ratio,
        write: ok ? Number((target / ratio).toFixed(2)) : null,
        rank: t.ty_buybox_order,
        block: !ok ? 'kampanya oranı hesaplanamadı' : null };
    }
    // Hepsiburada: yazdığımız fiyat = görünen fiyat (1:1)
    if (h && hbVis != null && Math.abs(hbVis - target) / target > TOL) {
      row.hepsiburada = { current: hbVis, canApply: h.is_salable !== false, ratio: null,
        write: Number(target.toFixed(2)), block: h.is_salable === false ? 'listing pasif' : null };
    }
    if (row.trendyol || row.hepsiburada) rows.push(row);
  }
  rows.sort((a, b) => {
    const d = (r) => Math.max(...['trendyol', 'hepsiburada'].map((c) => (r[c] ? Math.abs(r[c].current - r.target) / r.target : 0)));
    return d(b) - d(a);
  });

  const bloklu = rows.flatMap((r) => ['trendyol', 'hepsiburada'].map((c) => r[c]).filter((c) => c && !c.canApply));
  const chip = (k, l) => (
    <a key={k} href={`/fiyatlandirma/esitle?ref=${k}`} className="chip"
      style={k === ref ? { background: '#f0fdf4', color: '#16a34a', fontWeight: 600 } : { background: '#f5f5f4', color: '#78716c' }}>{l}</a>
  );

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Fiyat eşitleme</h1>
        <a href="/fiyatlandirma" style={{ color: '#2563eb', fontSize: 13 }}>← Fiyatlandırma</a>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <span className="sub" style={{ alignSelf: 'center' }}>Hedef:</span>
          {chip('web', 'Web fiyatı')}{chip('min', 'En düşük')}{chip('max', 'En yüksek')}
        </div>
      </div>
      <p className="sub" style={{ marginBottom: 12 }}>Seçtiğin hedef fiyata göre pazaryerlerindeki <b>görünen fiyatı</b> eşitler. Hiçbir şey otomatik yazılmaz — satır satır seç, onayla, öyle uygulanır. Her yazım kaydedilir.</p>

      <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
        <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>
          ⚠️ <b>Trendyol'da yazdığımız fiyat, müşterinin gördüğü fiyat DEĞİLDİR.</b> Trendyol listeleme fiyatına kampanya indirimi uygular
          (örn. liste 1.060₺ → müşteri 480₺, yani %45). Bu yüzden hedef görünen fiyata ulaşmak için <b>liste fiyatı = hedef ÷ kampanya oranı</b> yazılır;
          tabloda "Kanala yazılacak" sütununda bunu görürsün. Kampanya oranı değişirse görünen fiyat da kayar — uyguladıktan sonra Trendyol'da kontrol et.
          Buybox'ı rakipte olan ürünlerde eşitleme yapılmaz (görünen fiyat bizim değil). Hepsiburada'da yazılan fiyat = görünen fiyat (birebir).
        </p>
      </div>

      {bloklu.length > 0 && (
        <p className="sub" style={{ margin: '0 0 8px' }}>{bloklu.length} değişiklik uygulanamıyor ({[...new Set(bloklu.map((b) => b.block))].join(', ')}) — listede gösterilmedi.</p>
      )}

      <EqualizeTable rows={rows} />

      {(log || []).length > 0 && (
        <div className="card">
          <h2>Son fiyat yazımları</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Tarih</th><th style={{ fontWeight: 400 }}>Ürün</th>
              <th style={{ fontWeight: 400 }}>Kanal</th><th style={{ fontWeight: 400, textAlign: 'right' }}>Eski → Hedef</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Yazılan</th><th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
            </tr></thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0', color: '#78716c' }}>{new Date(l.applied_at).toLocaleDateString('tr-TR')}</td>
                  <td>{(l.title || l.product_key || '').slice(0, 28)}</td>
                  <td style={{ color: '#78716c' }}>{l.channel === 'trendyol' ? 'Trendyol' : 'Hepsiburada'}</td>
                  <td style={{ textAlign: 'right' }}>{tl(l.old_price)} → {tl(l.new_price)}</td>
                  <td style={{ textAlign: 'right' }}>{tl(l.written_price)}</td>
                  <td style={{ textAlign: 'right', color: l.status === 'ok' ? '#16a34a' : '#dc2626' }}>{l.status === 'ok' ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
