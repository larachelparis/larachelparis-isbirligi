import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';
import UploadReport from '../favori-rapor/UploadReport';

export const dynamic = 'force-dynamic';

const roasColor = (v) => (v == null ? '#78716c' : v >= 8 ? '#16a34a' : v >= 3 ? '#d97706' : '#dc2626');

export default async function KampanyaIndirim() {
  const supabase = createClient();
  const { data } = await supabase
    .from('promotions').select('*').order('gross_revenue', { ascending: false });

  const rows = (data || []).filter((p) => Number(p.gross_revenue) > 0);
  const lastSync = (data || []).map((p) => p.captured_at).filter(Boolean).sort().pop();
  const daysAgo = lastSync ? Math.floor((Date.now() - new Date(lastSync).getTime()) / 86400000) : null;
  const stale = daysAgo != null && daysAgo >= 7;

  const totRev = rows.reduce((s, p) => s + Number(p.gross_revenue || 0), 0);
  const totDisc = rows.reduce((s, p) => s + Number(p.discount_amount || 0) + Number(p.spend || 0), 0);
  const best = [...rows].filter((p) => p.roas != null).sort((a, b) => b.roas - a.roas)[0];
  const deep = rows.filter((p) => p.roas != null && p.roas < 3);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h1 className="h1" style={{ margin: 0 }}>Kampanya, İndirim & Kupon performansı</h1>
        <div style={{ marginLeft: 'auto' }}><UploadReport /></div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>
        Trendyol panel raporundan (API'de yok, Excel ile yüklenir — Kampanya/İndirim/Kupon raporu). Her promosyonun gerçek getirisi (ROAS), sepet etkisi ve dönüşümü. Yükledikçe yeniler eklenir, mevcutlar güncellenir.
        {lastSync && <> Son yükleme: {new Date(lastSync).toLocaleDateString('tr-TR')} ({daysAgo === 0 ? 'bugün' : `${daysAgo} gün önce`}).</>}
      </p>

      {stale && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p className="sub" style={{ margin: 0, color: '#92400e' }}>🔄 Rapor {daysAgo} günlük — Trendyol Raporları sayfasından yeniden yükle.</p>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card"><p className="sub">Henüz kampanya/indirim raporu yüklenmedi.</p></div>
      ) : (
        <>
          <div className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
            <div className="mc"><p className="l">Promosyon cirosu</p><p className="v">{tl(Math.round(totRev))}</p></div>
            <div className="mc"><p className="l">Verilen indirim/bütçe</p><p className="v" style={{ color: '#dc2626' }}>{tl(Math.round(totDisc))}</p></div>
            <div className="mc"><p className="l">En verimli getiri</p><p className="v" style={{ color: '#16a34a' }}>{best ? `${Number(best.roas).toFixed(1)}x` : '—'}</p></div>
          </div>

          <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
            <p style={{ margin: 0, fontSize: 13.5, color: '#166534' }}>
              <b>Çıkarım:</b> Düşük indirimli <b>koşullu promosyonlar</b> (2. ürüne %15 → getiri 16.9x, Ekstra %2 → 55x, 4 Al 3 Öde → sepet 4.3 adet) hem yüksek getiri hem sepet büyütüyor — bunları sürdür/artır.
              {deep.length > 0 && <> <b style={{ color: '#dc2626' }}>Dikkat:</b> derin tekil indirimler (getiri &lt;3x) marjı yiyor: {deep.slice(0, 2).map((p) => p.name?.slice(0, 28)).join(', ')}.</>}
              {' '}<b>Trendyol karşılamalı</b> kampanyalar getiriyi yükseltir (indirim maliyetini Trendyol paylaşır).
            </p>
          </div>

          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Promosyon</th><th>Tür</th><th>Durum</th>
                  <th className="right">Ciro</th>
                  <th className="right">İndirim/bütçe</th>
                  <th className="right">Getiri</th>
                  <th className="right">Sepet</th>
                  <th className="right">Dönüşüm</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td style={{ maxWidth: 260 }}>{p.name}</td>
                    <td style={{ color: '#78716c' }}>{p.kind === 'kampanya' ? 'Kampanya' : 'İndirim'}</td>
                    <td><span style={{ fontSize: 11, color: p.status === 'Devam Ediyor' ? '#16a34a' : p.status === 'İptal Edildi' ? '#dc2626' : '#78716c' }}>{p.status}</span></td>
                    <td className="right" style={{ fontWeight: 500 }}>{tl(p.gross_revenue)}</td>
                    <td className="right" style={{ color: '#dc2626' }}>{tl(Number(p.discount_amount || 0) + Number(p.spend || 0))}</td>
                    <td className="right" style={{ color: roasColor(p.roas), fontWeight: 600 }}>{p.roas != null ? `${Number(p.roas).toFixed(1)}x` : '—'}</td>
                    <td className="right" style={{ color: '#57534e' }}>{p.avg_basket ? `${tl(p.avg_basket)}/${Number(p.avg_qty).toFixed(1)}ad` : '—'}</td>
                    <td className="right">{p.conversion_rate != null ? `%${Number(p.conversion_rate).toFixed(1)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
