import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function Buybox() {
  const supabase = createClient();
  const { data } = await supabase
    .from('products')
    .select('id,title,sale_price,ty_buybox_order,ty_buybox_price,ty_multiseller,ty_buybox_synced_at')
    .eq('ty_multiseller', true);

  const rows = (data || []).map((p) => {
    const own = Number(p.sale_price) || 0;
    const bb = Number(p.ty_buybox_price) || 0;
    const lost = p.ty_buybox_order && p.ty_buybox_order !== 1;
    const gapPct = own && bb ? Math.round((own - bb) / own * 100) : null;
    // öneri: küçük farkta buybox fiyatının 1₺ altına in; büyük farkta (gri pazar dampingi) fiyat kırma, ihlal bildir
    let advice = null;
    if (lost && bb > 0) {
      advice = gapPct != null && gapPct <= 10 && bb > 1
        ? { type: 'price', target: Math.round((bb - 1) * 100) / 100 }
        : { type: 'ipr' };
    }
    return { ...p, own, bb, lost, gapPct, advice };
  }).sort((a, b) => (b.lost - a.lost) || (b.gapPct || 0) - (a.gapPct || 0));

  const priceable = rows.filter((r) => r.advice?.type === 'price');
  const iprOnly = rows.filter((r) => r.advice?.type === 'ipr');
  const lostCount = rows.filter((r) => r.lost).length;
  const wonCount = rows.length - lostCount;
  const lastSync = (data || []).map((p) => p.ty_buybox_synced_at).filter(Boolean).sort().pop();
  const daysAgo = lastSync ? Math.floor((Date.now() - new Date(lastSync).getTime()) / 86400000) : null;

  return (
    <>
      <h1 className="h1">Buybox durumu</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Ürünlerini Trendyol'da BAŞKA satıcılar da satıyor mu (reseller/gri pazar) + buybox (varsayılan satış) sende mi. Buybox kaybedilen üründe satışı rakip satıcı alır. Her gün otomatik güncellenir{lastSync ? ` · son kontrol: ${daysAgo === 0 ? 'bugün' : `${daysAgo} gün önce`} (${new Date(lastSync).toLocaleDateString('tr-TR')})` : ''}.</p>

      <div className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="mc"><p className="l">Başka satıcısı olan ürün</p><p className="v" style={{ color: '#dc2626' }}>{rows.length}</p></div>
        <div className="mc"><p className="l">Buybox sende</p><p className="v" style={{ color: '#16a34a' }}>{wonCount}</p></div>
        <div className="mc"><p className="l">Buybox kaybedilen</p><p className="v" style={{ color: lostCount ? '#dc2626' : '#16a34a' }}>{lostCount}</p></div>
      </div>

      {lostCount > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <p className="sub" style={{ margin: 0, color: '#dc2626' }}>⚠ {lostCount} üründe buybox'ı kaybettin — bu ürünlerde "Sepete ekle" varsayılan olarak rakip satıcıya gidiyor, satışı onlar alıyor. Buybox'ı etkileyen 6 metrik: fiyat (en önemli), satıcı puanı, hızlı teslimat, kargo bedava, kampanya derinliği, operasyon statüsü (turuncu→altta, kırmızı→hiç girmez).</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <h2 style={{ color: '#15803d' }}>🛡 En etkili çözüm: Marka İhlal Bildirimi (mineaderm marka sahibi)</h2>
          <p style={{ margin: '4px 0 8px', fontSize: 13.5, color: '#166534' }}>
            mineaderm üretici/marka sahibi olduğu için, ürünlerini izinsiz satan yetkisiz satıcıları Trendyol'a bildirip <b>satışa kapattırabilir</b> — fiyat kırmadan buybox'ı geri almanın en kesin yolu. Bildirilen satıcının ürünü, gerekli belgeleri sağlayana kadar açılmaz.
          </p>
          <p style={{ margin: 0, fontSize: 13, color: '#166534' }}>
            <b>Yol:</b> <a href="https://partner.trendyol.com/risk-management/ipr" target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>Satıcı Paneli → Ürün → Belge ve Tescil İşlemleri → İhlal Bildirimleri</a> → "Yeni İhlal Bildirimi" → <b>Satıcı Bazlı Marka İhlal Bildirimi</b> ile {rows.length} satıcıyı bildir. Sonra "Oluşturduğum İhlal Bildirimleri"nden takip et.
          </p>
        </div>
      )}

      {(priceable.length > 0 || iprOnly.length > 0) && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <h2 style={{ color: '#92400e' }}>🎯 Önerilen aksiyonlar</h2>
          {priceable.length > 0 && (
            <>
              <p style={{ margin: '4px 0 4px', fontSize: 13, color: '#92400e' }}><b>Fiyatla geri alınabilir ({priceable.length})</b> — fark ≤%10, buybox fiyatının 1₺ altına inmek yeterli:</p>
              <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 13, color: '#78350f' }}>
                {priceable.map((r) => (
                  <li key={r.id} style={{ margin: '2px 0' }}>
                    <a href={`/urunler/${r.id}`} style={{ color: '#b45309', fontWeight: 600 }}>{r.title.split('/')[0].trim().slice(0, 42)}</a>: {tl(r.own)} → <b>{tl(r.advice.target)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
          {iprOnly.length > 0 && (
            <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}><b>Fiyat kırma — ihlal bildir ({iprOnly.length}):</b> {iprOnly.map((r) => r.title.split('/')[0].trim().slice(0, 30)).join(' · ')}. Fark %10'dan büyük (gri pazar dampingi); fiyatla yarışma, yukarıdaki marka ihlal bildirimini kullan.</p>
          )}
        </div>
      )}

      <div className="card">
        <h2>Başka satıcısı olan ürünler · kaybedilenler önce</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '6px 0' }}>Ürün</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Bizim fiyat</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Buybox fiyat</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Fark</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıra</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Öneri</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4', background: r.lost ? '#fff7ed' : 'transparent' }}>
                <td style={{ padding: '8px 0' }}><a href={`/urunler/${r.id}`} style={{ color: '#2563eb' }}>{r.title.split('/')[0].trim().slice(0, 42)}</a></td>
                <td style={{ textAlign: 'right', fontWeight: 500 }}>{tl(r.own)}</td>
                <td style={{ textAlign: 'right', color: '#dc2626' }}>{tl(r.bb)}</td>
                <td style={{ textAlign: 'right', color: r.gapPct > 0 ? '#dc2626' : '#78716c' }}>{r.gapPct != null ? `%${r.gapPct}` : '—'}</td>
                <td style={{ textAlign: 'right' }}>{r.ty_buybox_order || '—'}.</td>
                <td style={{ textAlign: 'right' }}>
                  {r.lost
                    ? <span className="chip" style={{ background: '#fef2f2', color: '#dc2626' }}>Kaybedildi</span>
                    : <span className="chip" style={{ background: '#f0fdf4', color: '#16a34a' }}>Sende ✓</span>}
                </td>
                <td style={{ textAlign: 'right', fontSize: 12.5 }}>
                  {!r.advice
                    ? <span style={{ color: '#a8a29e' }}>Koru</span>
                    : r.advice.type === 'price'
                      ? <span style={{ color: '#d97706', fontWeight: 600 }} title="Fark ≤%10 — buybox fiyatının 1₺ altına inerek geri alınabilir">{tl(r.advice.target)} yap</span>
                      : <span style={{ color: '#dc2626', fontWeight: 600 }} title="Fark >%10 (gri pazar dampingi) — fiyat kırma, marka ihlal bildirimi yap">Fiyat kırma → ihlal bildir</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="sub">Hiçbir üründe başka satıcı yok — hepsi tek satıcı (otomatik buybox). 👍</p>}
      </div>
    </>
  );
}
