import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function Kanallar() {
  const supabase = createClient();
  const { data } = await supabase.from('ga_channels').select('*').order('rank', { ascending: true });
  const ch = data || [];
  const totalRev = ch.reduce((s, c) => s + Number(c.revenue), 0);
  const totalSess = ch.reduce((s, c) => s + Number(c.sessions), 0);
  const totalPur = ch.reduce((s, c) => s + Number(c.purchases), 0);
  const maxRev = Math.max(...ch.map((c) => Number(c.revenue)), 1);
  const organic = ch.find((c) => c.channel === 'Organik arama');
  const organicShare = organic && totalRev ? Math.round(Number(organic.revenue) / totalRev * 100) : 0;
  const pmax = ch.find((c) => c.channel.startsWith('Çapraz'));
  const aov = (c) => (Number(c.purchases) ? Number(c.revenue) / Number(c.purchases) : 0);
  const genelAov = totalPur ? totalRev / totalPur : 0;
  const enYuksekAov = ch.filter((c) => c.purchases >= 5).sort((a, b) => aov(b) - aov(a))[0];

  return (
    <>
      <h1 className="h1">Kanal geliri (GA4)</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Google Analytics 4 · mineaderm.com · son 1 yıl. Hangi kanal ne kadar ziyaretçi, satış ve gelir getiriyor.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Oturum (1 yıl)</p><p className="v">{num(totalSess)}</p></div>
        <div className="mc"><p className="l">İzlenen satış</p><p className="v">{num(totalPur)}</p></div>
        <div className="mc"><p className="l">İzlenen gelir</p><p className="v">{tl(totalRev)}</p></div>
        <div className="mc"><p className="l">En büyük kanal</p><p className="v" style={{ fontSize: 18 }}>Organik arama</p></div>
      </div>

      <div className="card">
        <h2>Otomatik içgörüler</h2>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: '1px solid #f5f5f4' }}>
          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: '#f0fdf4', color: '#16a34a', whiteSpace: 'nowrap' }}>Fırsat</span>
          <div><p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Organik arama gelirin %{organicShare}'i</p>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>En değerli kanalın bu — {organic ? tl(organic.revenue) : ''} gelir, {organic ? organic.purchases : 0} satış (dönüşüm oranı en yüksek). Ama SEO denetiminde organik düşüşte görünüyor → bu kanalı korumak en kârlı yatırım.</p></div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: '1px solid #f5f5f4' }}>
          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: '#fef2f2', color: '#dc2626', whiteSpace: 'nowrap' }}>Kritik</span>
          <div><p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>GA4 dönüşüm takibi eksik</p>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>GA4 son 1 yılda {num(totalPur)} satış izledi; Shopify ise ~17.175 sipariş gösteriyor. Yani GA4 satışların yalnızca ~%{Math.round(totalPur / 17175 * 100)}'ini yakalıyor. E-ticaret etiketlemesi düzeltilmeli — yoksa kanal kârlılığı yanlış okunur.</p></div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: '1px solid #f5f5f4' }}>
          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: '#fffbeb', color: '#d97706', whiteSpace: 'nowrap' }}>Uyarı</span>
          <div><p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Google PMax: çok trafik, az satış</p>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>Çapraz ağ (PMax) {pmax ? num(pmax.sessions) : 0} oturumla en çok trafiği getiriyor ama yalnızca {pmax ? pmax.purchases : 0} satış. Reklamlar sayfasındaki düşük ROAS ile birebir örtüşüyor. <b>Aksiyon:</b> PMax bütçesini kıs, arama/marka kampanyasına kaydır; ürün başlık/görsellerini düzelt (dönüşüm sorunu trafik değil).</p></div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0' }}>
          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: '#eff6ff', color: '#2563eb', whiteSpace: 'nowrap' }}>Sepet ort.</span>
          <div><p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Genel sepet ortalaması (AOV) ~{tl(Math.round(genelAov))}</p>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{enYuksekAov ? <>En yüksek sepetli kanal <b>{enYuksekAov.channel}</b> (~{tl(Math.round(aov(enYuksekAov)))}). </>: ''}AOV'yi yukarı çekmek en hızlı kâr kaldıracı: "X₺ üzeri kargo bedava" eşiğini ortalamanın ~%15 üstüne koy, 2. ürüne indirim/set kur, sepete tamamlayıcı ürün öner. (Not: Trendyol API ürün bazlı CTR/dönüşüm vermez — o metrikler Trendyol satıcı panelinde; buradaki AOV/dönüşüm GA4'ten.)</p></div>
        </div>
      </div>

      <div className="card">
        <h2>Kanallar · gelire göre</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Kanal</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Oturum</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Satış</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Dönüşüm</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Sepet ort.</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Gelir</th>
          </tr></thead>
          <tbody>
            {ch.map((c) => {
              const cr = Number(c.sessions) ? (Number(c.purchases) / Number(c.sessions) * 100) : 0;
              return (
                <tr key={c.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>
                    {c.channel}
                    <div style={{ height: 4, borderRadius: 2, background: '#f5f5f4', marginTop: 4, maxWidth: 220 }}>
                      <div style={{ width: `${Math.round(Number(c.revenue) / maxRev * 100)}%`, height: 4, borderRadius: 2, background: '#16a34a' }} />
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>{num(c.sessions)}</td>
                  <td style={{ textAlign: 'right' }}>{num(c.purchases)}</td>
                  <td style={{ textAlign: 'right', color: cr >= 3 ? '#16a34a' : cr < 0.6 ? '#dc2626' : '#78716c' }}>%{cr.toFixed(1)}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{c.purchases ? tl(Math.round(aov(c))) : '—'}</td>
                  <td style={{ textAlign: 'right', fontWeight: 500 }}>{tl(c.revenue)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Google Analytics 4 (property mineaderm.com). Not: GA4 kanal sınıflaması Clarity'den farklı olabilir; kanal kârlılığı için GA4 esas alınır. Mutlak gelir Shopify'da daha yüksek (GA izlemesi eksik).</p>
    </>
  );
}
