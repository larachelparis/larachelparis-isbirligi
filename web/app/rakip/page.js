import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function GoogleRakip() {
  const supabase = createClient();
  const { data: comps } = await supabase.from('product_competitors').select('product_id,title,price,seller,is_trendyol,keyword');
  const { data: prods } = await supabase.from('products').select('id,title,sale_price');
  const pmap = {}; for (const p of prods || []) pmap[p.id] = p;

  const byp = {};
  for (const c of comps || []) { (byp[c.product_id] ||= []).push(c); }

  const rows = Object.entries(byp).map(([pid, list]) => {
    const p = pmap[pid]; if (!p) return null;
    const own = Number(p.sale_price) || 0;
    const cheaper = list.filter((c) => Number(c.price) < own).length;
    const pricier = list.filter((c) => Number(c.price) > own).length;
    const cheapest = Math.min(...list.map((c) => Number(c.price)).filter((x) => x > 0));
    return { pid, title: p.title, keyword: list[0]?.keyword, own, cheaper, pricier, rank: own ? cheaper + 1 : null, total: list.length + 1, cheapest };
  }).filter(Boolean).sort((a, b) => (b.cheaper) - (a.cheaper));

  const sellerCount = {};
  for (const c of comps || []) { const s = c.seller; if (s) sellerCount[s] = (sellerCount[s] || 0) + 1; }
  const topSellers = Object.entries(sellerCount).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const avgCheaper = rows.length ? (rows.reduce((s, r) => s + r.cheaper, 0) / rows.length).toFixed(1) : 0;

  return (
    <>
      <h1 className="h1">Google reklam rakipleri</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Google Shopping/reklamlarında ürünlerimizle birlikte çıkan rakipler + fiyat konumumuz. <b>Sıra</b> = fiyatımıza göre kaçıncı ucuzuz (1 = en ucuz). Trendyol'un kendi arama sıralaması ürün sayfalarındaki 🟠 Trendyol rakipleri kartında.</p>

      <div className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="mc"><p className="l">İncelenen ürün</p><p className="v">{rows.length}</p></div>
        <div className="mc"><p className="l">Ort. daha ucuz rakip</p><p className="v" style={{ color: avgCheaper > 3 ? '#dc2626' : '#16a34a' }}>{avgCheaper}</p></div>
        <div className="mc"><p className="l">Farklı rakip satıcı</p><p className="v">{Object.keys(sellerCount).length}</p></div>
      </div>

      <div className="card">
        <h2>Ürün başına fiyat konumumuz</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Çok rakibin daha ucuz olduğu ürünler önce — bu ürünlerde fiyat/değer iletişimi kritik.</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '6px 0' }}>Ürün</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Bizim fiyat</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat sıramız</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ucuz · pahalı</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>En ucuz rakip</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.pid} style={{ borderTop: '1px solid #f5f5f4' }}>
                <td style={{ padding: '8px 0' }}>
                  <a href={`/urunler/${r.pid}`} style={{ color: '#2563eb' }}>{r.title.split('/')[0].trim().slice(0, 40)}</a>
                  <span style={{ display: 'block', fontSize: 11, color: '#a8a29e' }}>"{r.keyword}"</span>
                </td>
                <td style={{ textAlign: 'right', fontWeight: 500 }}>{tl(r.own)}</td>
                <td style={{ textAlign: 'right', color: r.rank <= 3 ? '#16a34a' : r.rank > r.total / 2 ? '#dc2626' : '#78716c', fontWeight: 600 }}>{r.rank}. / {r.total}</td>
                <td style={{ textAlign: 'right' }}><span style={{ color: '#16a34a' }}>{r.cheaper}</span> · <span style={{ color: '#dc2626' }}>{r.pricier}</span></td>
                <td style={{ textAlign: 'right', color: '#78716c' }}>{Number.isFinite(r.cheapest) ? tl(r.cheapest) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="sub">Henüz Google rakip verisi yok.</p>}
      </div>

      <div className="card">
        <h2>En sık karşımıza çıkan rakipler (satıcı/site)</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Google'da ürünlerimizle en çok birlikte çıkan satıcılar — kaç üründe rakip oldular.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {topSellers.map(([s, n]) => (
            <span key={s} style={{ fontSize: 12.5, padding: '4px 11px', borderRadius: 14, background: /trendyol/i.test(s) ? '#fff7ed' : '#f5f5f4', color: /trendyol/i.test(s) ? '#f97316' : '#57534e', border: '1px solid #e7e5e4' }}>
              {s} <b>{n}</b>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
