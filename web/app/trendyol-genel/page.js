import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const dfmt = (s) => { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// Bir ürünün listing sorunu (varsa) — öncelik sırasına göre tek sebep
function sorun(p) {
  if (p.ty_blacklisted) return { t: 'kara listede', sev: 2 };
  if (p.ty_rejected) return { t: 'reddedildi', sev: 2 };
  if (!p.approved) return { t: 'onaysız', sev: 2 };
  if (p.ty_archived) return { t: 'arşivde', sev: 1 };
  if (p.ty_locked) return { t: '🔒 kilitli', sev: 2 };
  if (!p.on_sale) return { t: 'satışa kapalı', sev: 1 };
  if (!p.stock) return { t: '⚠ stok yok', sev: 2 };
  return null;
}

export default async function TrendyolGenel() {
  const supabase = createClient();
  const [{ data: sum }, { data: prods }] = await Promise.all([
    supabase.from('ty_summary').select('*').maybeSingle(),
    supabase.from('products').select('id,title,sale_price,list_price,stock,approved,on_sale,ty_archived,ty_locked,ty_rejected,ty_blacklisted,ty_has_campaign,ty_buybox_order,ty_our_price,sales_units_30d')
      .order('sales_revenue_365d', { ascending: false, nullsFirst: false }),
  ]);

  const all = prods || [];
  if (!all.length) {
    return (<><h1 className="h1">Trendyol Genel Bakış</h1>
      <div className="card"><p className="sub" style={{ margin: 0 }}>Ürün verisi henüz çekilmedi.</p></div></>);
  }

  const rows = all.map((p) => ({ ...p, iss: sorun(p) }));
  const sorunlu = rows.filter((r) => r.iss);
  const satista = rows.length - sorunlu.length;
  const stoksuz = rows.filter((r) => !r.stock).length;
  const bbKayip = rows.filter((r) => r.ty_buybox_order > 1).length;
  const bekleyen = (sum?.orders_created || 0) + (sum?.orders_picking || 0);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
        <h1 className="h1" style={{ margin: 0 }}>Trendyol Genel Bakış</h1>
        <span className="chip" style={{ background: '#fff5eb', color: '#F27A1A' }}>canlı · salt-okunur</span>
        {dfmt(sum?.updated_at) && <span className="sub" style={{ marginLeft: 'auto' }}>Güncelleme: {dfmt(sum.updated_at)}</span>}
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>mineaderm Trendyol mağazası · sipariş durumu + listing sağlığı. Sipariş sayıları son {sum?.window_days || 13} güne aittir (Trendyol API'si tek seferde en fazla 14 günlük pencere verir). Panelden Trendyol'a hiçbir değişiklik gönderilmez.</p>

      {/* Sipariş aksiyon kartları */}
      <div className="metrics">
        <div className="mc" style={bekleyen ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Paketlenecek sipariş</p>
          <p className="v" style={{ color: bekleyen ? '#dc2626' : '#16a34a' }}>{num(bekleyen)}</p>
        </div>
        <div className="mc"><p className="l">Kargoda</p><p className="v">{num((sum?.orders_shipped || 0) + (sum?.orders_at_collection || 0))}</p></div>
        <div className="mc"><p className="l">Teslim edilen</p><p className="v">{num(sum?.orders_delivered)}</p></div>
        <div className="mc" style={(sum?.orders_returned || 0) + (sum?.orders_cancelled || 0) ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
          <p className="l">İptal / iade</p>
          <p className="v" style={{ color: '#d97706' }}>{num(sum?.orders_cancelled)} <span style={{ fontSize: 13, color: '#a8a29e' }}>/ {num(sum?.orders_returned)}</span></p>
        </div>
      </div>

      {/* Listing sağlığı */}
      <div className="metrics">
        <div className="mc"><p className="l">Toplam ürün</p><p className="v">{num(rows.length)}</p></div>
        <div className="mc"><p className="l">Sorunsuz satışta</p><p className="v" style={{ color: '#16a34a' }}>{num(satista)}</p></div>
        <div className="mc" style={stoksuz ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Stoksuz</p><p className="v" style={{ color: stoksuz ? '#dc2626' : '#16a34a' }}>{num(stoksuz)}</p>
        </div>
        <div className="mc" style={bbKayip ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Buybox kaybedilen</p><p className="v" style={{ color: bbKayip ? '#dc2626' : '#16a34a' }}>{num(bbKayip)}</p>
        </div>
      </div>

      {bekleyen > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#991b1b' }}>📦 <b>{num(bekleyen)} sipariş paketlenmeyi bekliyor.</b> Trendyol Satıcı Paneli → Siparişler'den paketleyip kargoya ver. Termin süresi aşılırsa satıcı puanı düşer.</p>
        </div>
      )}

      {sorunlu.length > 0 && (
        <div className="card">
          <h2>Sorunlu listingler ({sorunlu.length})</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Satışa kapalı, arşivde, stoksuz veya onay/kilit sorunu olan ürünler. Bunlar satış üretemez.</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Satış 30g</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Sorun</th>
              </tr></thead>
              <tbody>
                {sorunlu.map((r) => (
                  <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '7px 0', maxWidth: 280 }}>
                      <a href={`/urunler/${r.id}`} style={{ color: '#2563eb' }}>{(r.title || '').split('/')[0].trim().slice(0, 42)}</a>
                    </td>
                    <td style={{ textAlign: 'right' }}>{r.ty_our_price ? tl(r.ty_our_price) : r.sale_price ? tl(r.sale_price) : '—'}</td>
                    <td style={{ textAlign: 'right', color: !r.stock ? '#dc2626' : undefined }}>{num(r.stock)}</td>
                    <td style={{ textAlign: 'right', color: '#78716c' }}>{r.sales_units_30d ? num(r.sales_units_30d) : '—'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap',
                        background: r.iss.sev === 2 ? '#fef2f2' : '#fffbeb', color: r.iss.sev === 2 ? '#dc2626' : '#d97706' }}>{r.iss.t}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Tüm ürünler ({rows.length})</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Satış 30g</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Buybox</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', maxWidth: 300 }}>
                    <a href={`/urunler/${r.id}`} style={{ color: '#2563eb' }}>{(r.title || '').split('/')[0].trim().slice(0, 44)}</a>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{r.ty_our_price ? tl(r.ty_our_price) : r.sale_price ? tl(r.sale_price) : '—'}</td>
                  <td style={{ textAlign: 'right', color: !r.stock ? '#dc2626' : undefined }}>{num(r.stock)}</td>
                  <td style={{ textAlign: 'right', color: r.sales_units_30d ? '#1c1917' : '#d6d3d1' }}>{r.sales_units_30d || '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {r.ty_buybox_order === 1 ? <span style={{ color: '#16a34a' }}>✓</span>
                      : r.ty_buybox_order ? <span style={{ color: '#dc2626' }}>✗ {r.ty_buybox_order}.</span>
                      : <span style={{ color: '#d6d3d1' }}>—</span>}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {r.iss
                      ? <span style={{ color: r.iss.sev === 2 ? '#dc2626' : '#d97706' }}>{r.iss.t}</span>
                      : <span style={{ color: '#16a34a' }}>satışta{r.ty_has_campaign ? ' · kampanyalı' : ''}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Fiyat = müşterinin gördüğü (buybox) fiyat. Veri: Trendyol Marketplace API, salt-okunur, günlük.</p>
    </>
  );
}
