import { createClient } from '../../lib/supabase/server';
import { num, tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const LABEL_STYLE = {
  '🔥 Gizli fırsat': { background: '#fef2f2', color: '#dc2626' },
  '👁 Görünmez (talep var)': { background: '#fffbeb', color: '#d97706' },
  '🛡 Lider (savun)': { background: '#f0fdf4', color: '#16a34a' },
  '📈 Yakın (ilk3\'e it)': { background: '#eff6ff', color: '#2563eb' },
  '💤 Düşük talep': { background: '#f5f5f4', color: '#a8a29e' },
  '⚔ Doygun/zor': { background: '#f5f5f4', color: '#78716c' },
};
const PRICE_STYLE = { ucuz: '#16a34a', 'rekabetçi': '#16a34a', 'pahalı': '#d97706', 'çok pahalı': '#dc2626' };

export default async function TrendyolFirsat() {
  const supabase = createClient();
  const { data } = await supabase
    .from('trendyol_opportunity')
    .select('*, products(id,title)')
    .order('score', { ascending: false });

  const rows = (data || []).map((o) => ({ ...o, pid: o.products?.id, title: o.products?.title || '—' }));
  const hidden = rows.filter((r) => r.opp_label?.startsWith('🔥'));
  const invisible = rows.filter((r) => r.own_rank == null);
  const visibleWell = rows.filter((r) => r.own_rank && r.own_rank <= 3);

  return (
    <>
      <h1 className="h1">Trendyol fırsat analizi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Bilimsel skor = <b>talep</b> (aylık arama) + <b>görünürlük açığı</b> (Trendyol aramasında ilk 50'deki sıramız) + <b>net marj</b> + <b>fiyat konumu</b> (rakip medyan fiyatına göre). Her ürün 50 rakibe kadar gerçek Trendyol verisiyle tarandı. En büyük kaçırılan fırsatlar üstte.
      </p>

      <div className="metrics">
        <div className="mc"><p className="l">İncelenen ürün</p><p className="v">{rows.length}</p></div>
        <div className="mc"><p className="l">🔥 Gizli fırsat</p><p className="v" style={{ color: '#dc2626' }}>{hidden.length}</p></div>
        <div className="mc"><p className="l">İlk 50'de görünmez</p><p className="v" style={{ color: '#d97706' }}>{invisible.length}</p></div>
        <div className="mc"><p className="l">Lider olduğun (ilk 3)</p><p className="v" style={{ color: '#16a34a' }}>{visibleWell.length}</p></div>
      </div>

      <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
        <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
          <b>Ana bulgu:</b> {rows.length} üründen <b>{invisible.length}'i</b> kendi kategori aramasında Trendyol ilk 50'sinde bile yok. Yani sorun "az rakipli niş bulmak" değil — <b>talep olan kategorilerde görünmüyoruz.</b> En hızlı kazanç: yüksek talepli + iyi marjlı + rekabetçi fiyatlı ama görünmeyen ürünlere <b>reklam + başlık/görsel + yorum</b> ile öne çıkmak (🔥). Fiyatı "çok pahalı" olanlarda önce fiyat/paket gözden geçirilmeli.
        </p>
      </div>

      <div className="card">
        <h2>Fırsat sıralaması · skora göre</h2>
        <table>
          <thead>
            <tr>
              <th>Ürün</th>
              <th className="right">Fırsat</th>
              <th className="right">Talep/ay</th>
              <th className="right">Görünürlük</th>
              <th className="right">Net marj</th>
              <th className="right">Fiyatın · rakip medyan</th>
              <th className="right">Skor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.pid} style={r.opp_label?.startsWith('🔥') ? { background: '#fef2f2' } : {}}>
                <td>
                  <a href={`/urunler/${r.pid}`} style={{ color: '#2563eb' }}>{r.title.split('/')[0].trim().slice(0, 38)}</a>
                  <span style={{ display: 'block', fontSize: 11, color: '#a8a29e' }}>"{r.query?.slice(0, 38)}"</span>
                </td>
                <td className="right"><span className="chip" style={LABEL_STYLE[r.opp_label] || { background: '#f5f5f4', color: '#78716c' }}>{r.opp_label || '—'}</span></td>
                <td className="right" style={{ fontWeight: 500 }}>{r.search_volume ? num(r.search_volume) : '—'}</td>
                <td className="right">{r.own_rank ? `${r.own_rank}.` : <span style={{ color: '#dc2626' }}>yok</span>}</td>
                <td className="right" style={{ color: r.net_margin >= 50 ? '#16a34a' : r.net_margin < 20 ? '#dc2626' : '#78716c' }}>{r.net_margin != null ? `%${r.net_margin}` : '—'}</td>
                <td className="right">
                  {r.our_price ? tl(r.our_price) : '—'}
                  {r.rival_median ? <span style={{ color: '#a8a29e' }}> · {tl(r.rival_median)}</span> : ''}
                  {r.price_position && r.price_position !== '?' && <span style={{ display: 'block', fontSize: 10.5, color: PRICE_STYLE[r.price_position] || '#a8a29e' }}>{r.price_position}</span>}
                </td>
                <td className="right" style={{ fontWeight: 600 }}>{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="sub">Henüz rakip verisi yok — rakip taraması çalışınca dolar.</p>}
      </div>

      <div className="card" style={{ background: '#faf5ff', borderColor: '#e9d5ff' }}>
        <p className="sub" style={{ margin: 0, color: '#6b21a8' }}>
          <b>🔥 Gizli fırsat</b> = talep yüksek + marj iyi + fiyat rekabetçi ama ilk 50'de yokuz (sadece görünürlük lazım). <b>👁 Görünmez</b> = talep var ama görünmüyoruz (fiyat/marj zayıf olabilir). <b>📈 Yakın</b> = ilk 20'desin, ilk 3'e it. <b>🛡 Lider</b> = ilk 3, pozisyonu savun. <b>💤 Düşük talep</b> / <b>⚔ Doygun</b> = öncelik düşük. Veri 2 günde bir tazelenir.
        </p>
      </div>
    </>
  );
}
