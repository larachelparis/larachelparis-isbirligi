import { createClient } from '../../../lib/supabase/server';
import { tl, num } from '../../../lib/ui';

export const dynamic = 'force-dynamic';

const isUs = (s) => (s || '').toLowerCase().includes('mineaderm');

export default async function HbBuybox() {
  const supabase = createClient();
  const { data } = await supabase.from('hb_buybox').select('*').order('seller_count', { ascending: false });
  const rows = data || [];

  if (!rows.length) {
    return (<><h1 className="h1">HB Buybox / Reseller</h1>
      <div className="card"><p className="sub" style={{ margin: 0 }}>Buybox verisi henüz çekilmedi. Günlük senkron dolduracak.</p></div></>);
  }

  const multi = rows.filter((r) => r.seller_count > 1);
  const lost = rows.filter((r) => r.our_rank && r.our_rank > 1);
  // Daha ucuz olduğumuz halde buybox'ı kaybedenler → fiyat değil, satıcı puanı/teslimat sorunu
  const cheaperButLosing = lost.filter((r) => r.our_price != null && r.winner_price != null && Number(r.our_price) <= Number(r.winner_price));
  const rakipler = {};
  for (const r of rows) for (const c of (r.competitors || [])) if (!isUs(c.name)) rakipler[c.name] = (rakipler[c.name] || 0) + 1;
  const topRakip = Object.entries(rakipler).sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 4 }}>HB Buybox / Reseller</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada listinglerimizde başka satıcılar var mı, satın alma kutusu (buybox) bizde mi, rakip kim ve kaça satıyor. Buybox'ı kaybettiğimizde müşteri <b>rakibin</b> ürününü alır — satış bize gelmez.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Takip edilen listing</p><p className="v">{num(rows.length)}</p></div>
        <div className="mc" style={multi.length ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
          <p className="l">Çok satıcılı</p><p className="v" style={{ color: multi.length ? '#d97706' : '#16a34a' }}>{num(multi.length)}</p>
        </div>
        <div className="mc" style={lost.length ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Buybox KAYBEDİLEN</p><p className="v" style={{ color: lost.length ? '#dc2626' : '#16a34a' }}>{num(lost.length)}</p>
        </div>
        <div className="mc" style={cheaperButLosing.length ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Ucuz olduğu halde kaybeden</p><p className="v" style={{ color: cheaperButLosing.length ? '#dc2626' : '#16a34a' }}>{num(cheaperButLosing.length)}</p>
        </div>
      </div>

      {cheaperButLosing.length > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <h2 style={{ color: '#991b1b' }}>⚠️ Daha ucuzuz ama buybox'ı kaybediyoruz — fiyat kırmak çözmez</h2>
          <p className="sub" style={{ margin: '0 0 8px', color: '#991b1b' }}>Bu ürünlerde rakipten <b>ucuz ya da eşit</b> olduğumuz halde kutu onda. Buybox sadece fiyata bakmaz: <b>satıcı puanı</b>, teslimat süresi ve kargo performansı belirleyici. Çözüm fiyat indirmek değil — satıcı puanını ve termin süresini iyileştirmek.</p>
          {cheaperButLosing.map((r) => (
            <div key={r.id} style={{ padding: '7px 0', borderTop: '1px solid #fee2e2', fontSize: 13 }}>
              <b>{(r.title || r.hb_sku).slice(0, 46)}</b>
              <div style={{ color: '#991b1b', marginTop: 2 }}>
                Biz: {tl(r.our_price)} (puan {r.our_rating ?? '—'}, {r.our_rank}. sıra) · Kazanan: <b>{r.winner_name}</b> {tl(r.winner_price)} (puan {r.winner_rating ?? '—'})
              </div>
            </div>
          ))}
        </div>
      )}

      {lost.length > 0 && (
        <div className="card">
          <h2>Buybox kaybedilen ürünler ({lost.length})</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Bizim fiyat</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıramız</th>
                <th style={{ fontWeight: 400 }}>Kutuyu kazanan</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Kazanan fiyat</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Fark</th>
              </tr></thead>
              <tbody>
                {lost.map((r) => {
                  const gap = r.our_price && r.winner_price ? Number(r.our_price) - Number(r.winner_price) : null;
                  return (
                    <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                      <td style={{ padding: '7px 0', maxWidth: 260 }}>{(r.title || r.hb_sku).slice(0, 40)}</td>
                      <td style={{ textAlign: 'right' }}>{tl(r.our_price)}</td>
                      <td style={{ textAlign: 'right', color: '#dc2626', fontWeight: 600 }}>{r.our_rank}.</td>
                      <td>{r.winner_name} <span style={{ color: '#a8a29e', fontSize: 11 }}>({r.winner_rating})</span></td>
                      <td style={{ textAlign: 'right', color: '#16a34a' }}>{tl(r.winner_price)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {gap == null ? '—' : gap > 0
                          ? <span style={{ color: '#dc2626' }}>+{tl(Math.round(gap))} pahalıyız</span>
                          : <span style={{ color: '#d97706' }}>ucuzuz, yine de kaybettik</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {topRakip.length > 0 && (
        <div className="card">
          <h2>Bizi en çok karşımıza çıkan satıcılar</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Kaç listingimizde karşımızda yer alıyorlar. Bunlar ürünlerimizi yeniden satan (reseller) satıcılar — marka koruma / yetkili satıcı politikası konusu.</p>
          {topRakip.map(([ad, n]) => (
            <div key={ad} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0', borderBottom: '1px solid #f5f5f4' }}>
              <span style={{ fontSize: 13, minWidth: 190 }}>{ad}</span>
              <div style={{ flex: 1, height: 12, background: '#f5f5f4', borderRadius: 6, overflow: 'hidden', maxWidth: 300 }}>
                <div style={{ width: `${Math.round((n / rows.length) * 100)}%`, height: 12, background: '#d97706' }} />
              </div>
              <span style={{ fontSize: 12.5, color: '#57534e' }}>{n} listing</span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Tüm listingler ({rows.length})</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Satıcı sayısı</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Bizim fiyat</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', maxWidth: 300 }}>{(r.title || r.hb_sku).slice(0, 44)}</td>
                  <td style={{ textAlign: 'right', color: r.seller_count > 1 ? '#d97706' : '#78716c' }}>{r.seller_count}</td>
                  <td style={{ textAlign: 'right' }}>{tl(r.our_price)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {r.our_rank === 1
                      ? <span style={{ color: '#16a34a' }}>✓ buybox bizde</span>
                      : r.our_rank ? <span style={{ color: '#dc2626' }}>✗ {r.our_rank}. sıra</span>
                      : <span style={{ color: '#a8a29e' }}>—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Veri: Hepsiburada Buybox API (salt-okunur, günlük). Buybox sırası fiyat + satıcı puanı + teslimat süresine göre belirlenir.</p>
    </>
  );
}
