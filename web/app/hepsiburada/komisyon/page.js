import { createClient } from '../../../lib/supabase/server';
import { tl, num } from '../../../lib/ui';
import DateRangePicker from '../../DateRangePicker';
import { resolveRange } from '../../../lib/dateRange';

export const dynamic = 'force-dynamic';

const rateColor = (r) => (r >= 20 ? '#dc2626' : r >= 15 ? '#d97706' : '#16a34a');

export default async function HBKomisyon({ searchParams }) {
  const { fromISO, toISO } = resolveRange(searchParams, 'son3');
  const supabase = createClient();
  const { data: items } = await supabase.from('hb_order_items').select('*')
    .gte('order_date', fromISO).lte('order_date', toISO + 'T23:59:59').limit(5000);
  const all = (items || []).filter((i) => (i.status || '').toLowerCase() !== 'cancelled' && i.commission_rate != null);

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
      <h1 className="h1" style={{ margin: 0 }}>HB Komisyon Denetimi</h1>
      <div style={{ marginLeft: 'auto' }}><DateRangePicker defaultPreset="son3" /></div>
    </div>
  );

  if (!all.length) {
    return (<>{header}<div className="card"><p className="sub" style={{ margin: 0 }}>Seçili tarih aralığında komisyon verisi yok. Aralığı genişlet.</p></div></>);
  }

  const totalRevenue = all.reduce((s, i) => s + Number(i.total_price || 0), 0);
  const totalCommission = all.reduce((s, i) => s + Number(i.commission || 0), 0);
  const blendedRate = totalRevenue ? (totalCommission / totalRevenue) * 100 : 0;

  // Ürün bazında ağırlıklı komisyon
  const byProd = {};
  for (const i of all) {
    const key = i.hb_sku || i.title || '—';
    const p = (byProd[key] ||= { title: i.title, sku: i.hb_sku, revenue: 0, commission: 0, units: 0, rate: Number(i.commission_rate) });
    p.revenue += Number(i.total_price || 0); p.commission += Number(i.commission || 0); p.units += Number(i.quantity || 0);
    if (!p.title && i.title) p.title = i.title;
  }
  const prods = Object.values(byProd)
    .map((p) => ({ ...p, effRate: p.revenue ? (p.commission / p.revenue) * 100 : p.rate }))
    .sort((a, b) => b.effRate - a.effRate);

  const highest = prods[0];

  return (
    <>
      {header}
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada'nın satışlarından kestiği komisyon — sipariş kalemlerinden gerçek oranlarla · seçili tarih aralığı. Salt-okunur.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Toplam komisyon</p><p className="v" style={{ color: '#d97706' }}>{tl(Math.round(totalCommission))}</p></div>
        <div className="mc"><p className="l">Birleşik oran</p><p className="v" style={{ color: rateColor(blendedRate) }}>%{blendedRate.toFixed(1)}</p></div>
        <div className="mc"><p className="l">Ciro (baz)</p><p className="v">{tl(Math.round(totalRevenue))}</p></div>
        <div className="mc"><p className="l">En yüksek oranlı</p><p className="v" style={{ fontSize: 15, color: rateColor(highest.effRate) }}>%{highest.effRate.toFixed(0)}</p></div>
      </div>

      <div className="card">
        <h2>Ürün bazında komisyon oranı ({prods.length})</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Yüksek oranlılar üstte. <span style={{ color: '#dc2626' }}>Kırmızı ≥%20</span>, <span style={{ color: '#d97706' }}>turuncu ≥%15</span>. Yüksek komisyonlu ürünlerde fiyat/kategori gözden geçirilebilir.</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Oran</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ciro</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ödenen komisyon</th>
          </tr></thead>
          <tbody>
            {prods.map((p, idx) => (
              <tr key={idx} style={{ borderTop: '1px solid #f5f5f4' }}>
                <td style={{ padding: '7px 0', maxWidth: 360 }}>{p.title || <span style={{ color: '#a8a29e' }}>SKU {p.sku}</span>}</td>
                <td style={{ textAlign: 'right' }}><span style={{ color: rateColor(p.effRate), fontWeight: 600 }}>%{p.effRate.toFixed(1)}</span></td>
                <td style={{ textAlign: 'right' }}>{tl(Math.round(p.revenue))}</td>
                <td style={{ textAlign: 'right', color: '#d97706' }}>{tl(Math.round(p.commission))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub" style={{ marginTop: 4 }}>Oranlar gerçekleşen siparişlerden hesaplanır (ödenen komisyon ÷ ciro). Kategori komisyonu değişirse burada görünür.</p>
    </>
  );
}
