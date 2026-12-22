import { createClient } from '../../../lib/supabase/server';
import { tl, num } from '../../../lib/ui';
import DateRangePicker from '../../DateRangePicker';
import { resolveRange } from '../../../lib/dateRange';

export const dynamic = 'force-dynamic';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export default async function HBSatis({ searchParams }) {
  const { fromISO, toISO } = resolveRange(searchParams, 'son3');
  const supabase = createClient();
  const { data: items } = await supabase.from('hb_order_items').select('*')
    .gte('order_date', fromISO).lte('order_date', toISO + 'T23:59:59').limit(5000);
  const all = (items || []).filter((i) => (i.status || '').toLowerCase() !== 'cancelled');

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
      <h1 className="h1" style={{ margin: 0 }}>HB Satış Analizi</h1>
      <div style={{ marginLeft: 'auto' }}><DateRangePicker defaultPreset="son3" /></div>
    </div>
  );

  if (!all.length) {
    return (<>{header}<div className="card"><p className="sub" style={{ margin: 0 }}>Seçili tarih aralığında sipariş yok. Aralığı genişlet veya günlük senkronu bekle.</p></div></>);
  }

  const revenue = all.reduce((s, i) => s + Number(i.total_price || 0), 0);
  const units = all.reduce((s, i) => s + Number(i.quantity || 0), 0);
  const orders = new Set(all.map((i) => i.order_number)).size;
  const commission = all.reduce((s, i) => s + Number(i.commission || 0), 0);
  const aov = orders ? revenue / orders : 0;

  // Ürün bazında
  const byProd = {};
  for (const i of all) {
    const key = i.hb_sku || i.title || '—';
    const p = (byProd[key] ||= { title: i.title, sku: i.hb_sku, units: 0, revenue: 0, commission: 0 });
    p.units += Number(i.quantity || 0); p.revenue += Number(i.total_price || 0); p.commission += Number(i.commission || 0);
    if (!p.title && i.title) p.title = i.title;
  }
  const prods = Object.values(byProd).sort((a, b) => b.revenue - a.revenue);

  // Ay bazında ciro
  const byMonth = {};
  for (const i of all) {
    if (!i.order_date) continue;
    const d = new Date(i.order_date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    byMonth[key] = (byMonth[key] || 0) + Number(i.total_price || 0);
  }
  const months = Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b));
  const maxM = Math.max(...months.map(([, v]) => v), 1);

  return (
    <>
      {header}
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada sipariş kalemlerinden — iptal hariç · seçili tarih aralığı. Kaynak: canlı OMS, salt-okunur.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Toplam ciro</p><p className="v">{tl(revenue)}</p></div>
        <div className="mc"><p className="l">Satılan adet</p><p className="v">{num(units)}</p></div>
        <div className="mc"><p className="l">Sipariş</p><p className="v">{num(orders)}</p></div>
        <div className="mc"><p className="l">Ort. sepet (AOV)</p><p className="v">{tl(Math.round(aov))}</p></div>
      </div>

      {months.length > 1 && (
        <div className="card">
          <h2>Ay bazında ciro</h2>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 160, marginTop: 10 }}>
            {months.map(([m, v]) => {
              const [y, mo] = m.split('-');
              return (
                <div key={m} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontSize: 11, color: '#57534e' }}>{tl(Math.round(v))}</span>
                  <div style={{ width: '100%', maxWidth: 54, height: `${(v / maxM) * 110}px`, background: 'linear-gradient(180deg,#ff6000,#d84315)', borderRadius: '5px 5px 0 0' }} />
                  <span style={{ fontSize: 11, color: '#a8a29e' }}>{AY[Number(mo) - 1]} {y.slice(2)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <h2>Ürün bazında satış ({prods.length})</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Adet</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ciro</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Komisyon</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Net</th>
          </tr></thead>
          <tbody>
            {prods.map((p, idx) => (
              <tr key={idx} style={{ borderTop: '1px solid #f5f5f4' }}>
                <td style={{ padding: '7px 0', maxWidth: 340 }}>{p.title || <span style={{ color: '#a8a29e' }}>SKU {p.sku}</span>}</td>
                <td style={{ textAlign: 'right' }}>{num(p.units)}</td>
                <td style={{ textAlign: 'right', fontWeight: 600 }}>{tl(Math.round(p.revenue))}</td>
                <td style={{ textAlign: 'right', color: '#d97706' }}>−{tl(Math.round(p.commission))}</td>
                <td style={{ textAlign: 'right', color: '#16a34a' }}>{tl(Math.round(p.revenue - p.commission))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub" style={{ marginTop: 4 }}>Net = ciro − Hepsiburada komisyonu (kargo/iade hariç). Geçmiş tüm siparişleri kapsar; günlük tazelenir.</p>
    </>
  );
}
