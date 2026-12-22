import { createClient } from '../../../lib/supabase/server';
import { tl, num } from '../../../lib/ui';
import DateRangePicker from '../../DateRangePicker';
import { resolveRange } from '../../../lib/dateRange';
import { hbSebepMetin } from '../../../lib/hbReasons';

export const dynamic = 'force-dynamic';

const n = (v) => (v == null ? null : Number(v));

export default async function HBUrunler({ searchParams }) {
  const { fromISO, toISO } = resolveRange(searchParams, 'son3');
  const supabase = createClient();
  const [{ data: listings }, { data: items }, { data: bb }] = await Promise.all([
    supabase.from('hb_listings').select('*'),
    supabase.from('hb_order_items').select('hb_sku,quantity,total_price,commission,status,order_date')
      .gte('order_date', fromISO).lte('order_date', toISO + 'T23:59:59').limit(5000),
    supabase.from('hb_buybox').select('hb_sku,our_rank,seller_count,winner_name,winner_price'),
  ]);

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
      <h1 className="h1" style={{ margin: 0 }}>HB Ürünler</h1>
      <div style={{ marginLeft: 'auto' }}><DateRangePicker defaultPreset="son3" /></div>
    </div>
  );

  const all = listings || [];
  if (!all.length) {
    return (<>{header}<div className="card"><p className="sub" style={{ margin: 0 }}>Ürün verisi henüz çekilmedi. Günlük senkron dolduracak.</p></div></>);
  }

  // Satış (seçili tarih aralığı, iptal hariç)
  const sales = {};
  for (const i of items || []) {
    if ((i.status || '').toLowerCase() === 'cancelled' || !i.hb_sku) continue;
    const s = (sales[i.hb_sku] ||= { units: 0, revenue: 0, commission: 0 });
    s.units += Number(i.quantity || 0);
    s.revenue += Number(i.total_price || 0);
    s.commission += Number(i.commission || 0);
  }
  const bbBy = {}; for (const b of bb || []) if (b.hb_sku) bbBy[b.hb_sku] = b;

  const rows = all.map((l) => {
    const s = sales[l.hb_sku] || { units: 0, revenue: 0, commission: 0 };
    const b = bbBy[l.hb_sku];
    return { ...l, ...s, net: s.revenue - s.commission, bb: b,
      rate: s.revenue > 0 ? (s.commission / s.revenue) * 100 : null };
  }).sort((a, b) => b.revenue - a.revenue || (b.stock || 0) - (a.stock || 0));

  const satan = rows.filter((r) => r.units > 0);
  const ciro = rows.reduce((t, r) => t + r.revenue, 0);
  const netTop = rows.reduce((t, r) => t + r.net, 0);
  const pasif = rows.filter((r) => !r.is_salable).length;
  const bbKayip = rows.filter((r) => r.bb?.our_rank > 1).length;
  const stoksuz = rows.filter((r) => r.is_salable && !r.stock).length;

  return (
    <>
      {header}
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada ürün ana listesi — fiyat, stok, seçili aralıktaki satış, komisyon sonrası net ve buybox durumu tek tabloda. Cirosu yüksek ürünler üstte.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Ürün</p><p className="v">{num(rows.length)}</p></div>
        <div className="mc"><p className="l">Satışı olan</p><p className="v" style={{ color: '#16a34a' }}>{num(satan.length)}</p></div>
        <div className="mc"><p className="l">Ciro (aralık)</p><p className="v">{tl(Math.round(ciro))}</p></div>
        <div className="mc"><p className="l">Net (komisyon sonrası)</p><p className="v" style={{ color: '#16a34a' }}>{tl(Math.round(netTop))}</p></div>
      </div>
      <div className="metrics">
        <div className="mc" style={bbKayip ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Buybox kaybedilen</p>
          <p className="v" style={{ color: bbKayip ? '#dc2626' : '#16a34a' }}>{num(bbKayip)}</p>
        </div>
        <div className="mc" style={pasif ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
          <p className="l">Pasif listing</p><p className="v" style={{ color: pasif ? '#d97706' : '#16a34a' }}>{num(pasif)}</p>
        </div>
        <div className="mc" style={stoksuz ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Stoksuz (satışta)</p><p className="v" style={{ color: stoksuz ? '#dc2626' : '#16a34a' }}>{num(stoksuz)}</p>
        </div>
        <div className="mc"><p className="l">Satışı olmayan</p><p className="v" style={{ color: '#78716c' }}>{num(rows.length - satan.length)}</p></div>
      </div>

      <div className="card">
        <h2>Tüm ürünler ({rows.length})</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 820 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Adet</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Ciro</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Kom.</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Net</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Buybox</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', maxWidth: 260 }}>
                    {r.merchant_sku
                      ? <a href={`/fiyatlandirma/${encodeURIComponent(r.merchant_sku)}`} style={{ color: '#2563eb' }} title="Fiyat geçmişi">
                          {(r.title || `SKU ${r.merchant_sku}`).split('/')[0].trim().slice(0, 40)}
                        </a>
                      : (r.title || r.hb_sku).slice(0, 40)}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{r.price ? tl(r.price) : '—'}</td>
                  <td style={{ textAlign: 'right', color: !r.stock ? '#dc2626' : undefined }}>{num(r.stock)}</td>
                  <td style={{ textAlign: 'right', color: r.units ? '#1c1917' : '#d6d3d1' }}>{r.units || '—'}</td>
                  <td style={{ textAlign: 'right', fontWeight: r.revenue ? 600 : 400, color: r.revenue ? '#1c1917' : '#d6d3d1', whiteSpace: 'nowrap' }}>
                    {r.revenue ? tl(Math.round(r.revenue)) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', color: '#d97706', whiteSpace: 'nowrap' }}>
                    {r.rate != null ? `%${r.rate.toFixed(0)}` : '—'}
                  </td>
                  <td style={{ textAlign: 'right', color: r.net ? '#16a34a' : '#d6d3d1', whiteSpace: 'nowrap' }}>
                    {r.net ? tl(Math.round(r.net)) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {!r.bb ? <span style={{ color: '#d6d3d1' }}>—</span>
                      : r.bb.our_rank === 1
                        ? <span style={{ color: '#16a34a' }}>✓{r.bb.seller_count > 1 ? ` (${r.bb.seller_count} satıcı)` : ''}</span>
                        : <span style={{ color: '#dc2626' }} title={`Kazanan: ${r.bb.winner_name} · ${r.bb.winner_price}₺`}>✗ {r.bb.our_rank}. sıra</span>}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {r.is_locked ? <span style={{ color: '#dc2626' }}>🔒 kilitli</span>
                      : r.is_salable ? <span style={{ color: '#16a34a' }}>satışta</span>
                      : <span style={{ color: '#d97706' }} title={hbSebepMetin(r.deactivation_reasons)}>pasif</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Satış rakamları seçili tarih aralığındandır (iptal hariç). Net = ciro − Hepsiburada komisyonu. Ürün adına tıkla → 3 kanal fiyat geçmişi. Salt-okunur.</p>
    </>
  );
}
