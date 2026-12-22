import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';
import { hbSebepler } from '../../lib/hbReasons';

export const dynamic = 'force-dynamic';

const dfmt = (s) => { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export default async function Hepsiburada() {
  const supabase = createClient();
  const { data: sum } = await supabase.from('hb_summary').select('*').single();
  const { data: listings } = await supabase.from('hb_listings').select('*').order('is_salable', { ascending: true }).order('stock', { ascending: true });

  if (!sum) {
    return (
      <>
        <h1 className="h1">Hepsiburada</h1>
        <div className="card"><p className="sub" style={{ margin: 0 }}>Hepsiburada verisi henüz çekilmedi. Günlük senkron (sync_hepsiburada.py) ilk çalışmasında dolar.</p></div>
      </>
    );
  }

  const all = listings || [];
  const passives = all.filter((l) => !l.is_salable);
  const outOfStock = all.filter((l) => l.is_salable && !l.stock);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
        <h1 className="h1" style={{ margin: 0 }}>Hepsiburada</h1>
        <span className="chip" style={{ background: '#fff3e0', color: '#d84315' }}>canlı · salt-okunur</span>
        {dfmt(sum.updated_at) && <span className="sub" style={{ marginLeft: 'auto' }}>Güncelleme: {dfmt(sum.updated_at)}</span>}
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>mineaderm Hepsiburada mağazası · listing sağlığı + sipariş durumu. Yazma yok — panelden HB'ye hiçbir değişiklik gönderilmez.</p>

      {/* Sipariş aksiyon kartları */}
      <div className="metrics">
        <div className="mc" style={sum.orders_open ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Paketlenecek sipariş</p>
          <p className="v" style={{ color: sum.orders_open ? '#dc2626' : '#16a34a' }}>{num(sum.orders_open)}</p>
        </div>
        <div className="mc"><p className="l">Kargoda</p><p className="v">{num(sum.orders_shipped)}</p></div>
        <div className="mc"><p className="l">Teslim edilen</p><p className="v">{num(sum.orders_delivered)}</p></div>
        <div className="mc"><p className="l">İptal</p><p className="v" style={{ color: sum.orders_cancelled ? '#d97706' : undefined }}>{num(sum.orders_cancelled)}</p></div>
      </div>

      {/* Listing sağlığı kartları */}
      <div className="metrics">
        <div className="mc"><p className="l">Toplam listing</p><p className="v">{num(sum.listings_total)}</p></div>
        <div className="mc"><p className="l">Satışta</p><p className="v" style={{ color: '#16a34a' }}>{num(sum.listings_salable)}</p></div>
        <div className="mc" style={sum.listings_passive ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
          <p className="l">Pasif</p><p className="v" style={{ color: sum.listings_passive ? '#d97706' : undefined }}>{num(sum.listings_passive)}</p>
        </div>
        <div className="mc" style={sum.listings_out_of_stock ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Stoksuz (satışta)</p><p className="v" style={{ color: sum.listings_out_of_stock ? '#dc2626' : '#16a34a' }}>{num(sum.listings_out_of_stock)}</p>
        </div>
      </div>

      {sum.orders_open > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#991b1b' }}>📦 <b>{num(sum.orders_open)} sipariş paketlenmeyi bekliyor.</b> Hepsiburada satıcı panelinden paketleyip kargoya verilmeli (paketleme kurgusu: API üzerinden — ayrı fazda otomatikleşecek).</p>
        </div>
      )}

      {passives.length > 0 && (
        <div className="card">
          <h2>Pasif listingler ({passives.length})</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Satışa kapalı — sebebiyle birlikte. Düzeltilirse tekrar satışa açılır.</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün / SKU</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Sebep</th>
            </tr></thead>
            <tbody>
              {passives.map((l) => (
                <tr key={l.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>{l.title || <span style={{ color: '#a8a29e' }}>SKU {l.merchant_sku}</span>}</td>
                  <td style={{ textAlign: 'right' }}>{l.price ? tl(l.price) : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{num(l.stock)}</td>
                  <td style={{ textAlign: 'right' }}>
                    {(() => {
                      const sebepler = hbSebepler(l.deactivation_reasons);
                      if (!sebepler.length) {
                        return <span style={{ color: '#a8a29e', fontSize: 12 }}>Sebep belirtilmemiş</span>;
                      }
                      return sebepler.map((s, i) => (
                        <span key={i} title={s.ne ? `${s.ne} (kod: ${s.kod})` : `Kod: ${s.kod}`}
                          style={{ display: 'inline-block', color: '#d97706', background: '#fffbeb',
                            padding: '1px 7px', borderRadius: 5, fontSize: 12, marginLeft: 4 }}>
                          {s.tr}
                        </span>
                      ));
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h2>Tüm listingler ({all.length})</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün / SKU</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Kargo</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
          </tr></thead>
          <tbody>
            {all.map((l) => (
              <tr key={l.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                <td style={{ padding: '7px 0', maxWidth: 320 }}>
                  {l.title || <span style={{ color: '#a8a29e' }}>SKU {l.merchant_sku}</span>}
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{l.price ? tl(l.price) : '—'}</td>
                <td style={{ textAlign: 'right', color: !l.stock ? '#dc2626' : undefined }}>{num(l.stock)}</td>
                <td style={{ textAlign: 'right', fontSize: 11.5, color: '#78716c', whiteSpace: 'nowrap' }}>{(l.cargo || '').split(',')[0] || '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {l.is_locked ? <span style={{ color: '#dc2626' }}>🔒 Kilitli</span>
                    : l.is_salable ? <span style={{ color: '#16a34a' }}>Satışta</span>
                    : <span style={{ color: '#d97706' }}>Pasif</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Hepsiburada Marketplace API (Listing + OMS), salt-okunur. Stok/fiyat güncelleme ve paketleme sonraki fazda, onayınla.</p>
    </>
  );
}
