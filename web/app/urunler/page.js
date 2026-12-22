import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

function scoreColor(s) {
  if (s == null) return '#a8a29e';
  if (s >= 80) return '#16a34a';
  if (s >= 60) return '#d97706';
  return '#dc2626';
}

export default async function Urunler() {
  const supabase = createClient();
  const { data: products } = await supabase
    .from('products')
    .select('id,title,category,sale_price,stock,visibility_score,sales_units_30d,sales_revenue_30d,sales_units_365d,sales_revenue_365d,season_peak,ty_buybox_order,ty_multiseller,ty_typo_count,ty_favorite_count,ty_favorite_raw')
    .order('sales_revenue_30d', { ascending: false, nullsFirst: false });

  const toplamCiro = (products || []).reduce((s, p) => s + Number(p.sales_revenue_30d || 0), 0);
  const toplamYil = (products || []).reduce((s, p) => s + Number(p.sales_revenue_365d || 0), 0);
  const lostBb = (products || []).filter((p) => p.ty_multiseller && p.ty_buybox_order && p.ty_buybox_order !== 1);
  const typoProds = (products || []).filter((p) => p.ty_typo_count > 0);
  const typoTotal = typoProds.reduce((s, p) => s + (p.ty_typo_count || 0), 0);
  const bbCell = (p) => {
    if (!p.ty_multiseller) return <span style={{ color: '#a8a29e', fontSize: 12 }}>tek satıcı</span>;
    if (p.ty_buybox_order && p.ty_buybox_order !== 1) return <span className="chip" style={{ background: '#fef2f2', color: '#dc2626' }}>Kaybedildi · {p.ty_buybox_order}.</span>;
    return <span className="chip" style={{ background: '#fff7ed', color: '#16a34a' }}>Sende ✓</span>;
  };

  return (
    <>
      <h1 className="h1">Ürünler · {products?.length ?? 0}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>30 günlük ciroya göre sıralı · 30g toplam {tl(Math.round(toplamCiro))} · 1 yıl toplam {tl(Math.round(toplamYil))} (Trendyol)</p>
      {lostBb.length > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ color: '#dc2626', fontWeight: 600 }}>⚠ {lostBb.length} üründe Trendyol buybox kaybedildi</span>
          <span style={{ fontSize: 13, color: '#b91c1c' }}>— satışı rakip satıcı alıyor: {lostBb.slice(0, 3).map((p) => p.title.split('/')[0].trim().slice(0, 22)).join(', ')}{lostBb.length > 3 ? '…' : ''}</span>
          <a href="/buybox" style={{ marginLeft: 'auto', color: '#dc2626', fontSize: 13, fontWeight: 500 }}>Buybox detayı →</a>
        </div>
      )}
      {typoProds.length > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ color: '#92400e', fontWeight: 600 }}>✍️ {typoProds.length} üründe toplam {typoTotal} yazım/imla hatası</span>
          <span style={{ fontSize: 13, color: '#92400e' }}>— ürün sayfasından "Düzeltmeyi Trendyol'a uygula" ile düzelt.</span>
        </div>
      )}
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Ürün</th><th>Kategori</th>
              <th className="right">Skor</th>
              <th className="right">❤ Favori</th>
              <th className="right">30g Satış</th><th className="right">30g Ciro</th>
              <th className="right">1y Satış</th><th className="right">1y Ciro</th>
              <th>Buybox</th>
              <th>Sezon zirve</th>
            </tr>
          </thead>
          <tbody>
            {(products || []).map((p) => (
              <tr key={p.id}>
                <td><a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{p.title}</a></td>
                <td style={{ color: '#78716c' }}>{p.category}</td>
                <td className="right" style={{ color: scoreColor(p.visibility_score), fontWeight: 500 }}>
                  {p.visibility_score ?? '—'}
                </td>
                <td className="right" style={{ color: p.ty_favorite_count >= 3000 ? '#dc2626' : '#78716c' }}>
                  {p.ty_favorite_raw || (p.ty_favorite_count != null ? num(p.ty_favorite_count) : '—')}
                </td>
                <td className="right">{num(p.sales_units_30d)}</td>
                <td className="right">{tl(p.sales_revenue_30d)}</td>
                <td className="right" style={{ color: '#57534e' }}>{num(p.sales_units_365d)}</td>
                <td className="right" style={{ color: '#57534e' }}>{tl(p.sales_revenue_365d)}</td>
                <td>{bbCell(p)}</td>
                <td style={{ color: '#78716c' }}>{p.season_peak || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
