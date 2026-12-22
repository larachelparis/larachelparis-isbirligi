import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';
import AutoAdvice from '../AutoAdvice';

export const dynamic = 'force-dynamic';

const star = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

export default async function YorumAnalizi() {
  const supabase = createClient();
  const { data: dist } = await supabase.from('reviews').select('rating').eq('source', 'trendyol');
  const { data: neg } = await supabase.from('reviews').select('rating,body,product_title,created_at_review').eq('source', 'trendyol').lte('rating', 3).not('body', 'is', null).order('rating', { ascending: true }).limit(40);
  const { data: lowProds } = await supabase.from('products').select('id,title,ty_avg_rating,ty_review_count').gte('ty_review_count', 5).order('ty_avg_rating', { ascending: true, nullsFirst: false }).limit(10);
  const { data: fewReviews } = await supabase.from('products').select('id,title,ty_avg_rating,ty_review_count,sales_units_30d').gt('sales_units_30d', 0).lt('ty_review_count', 15).order('sales_units_30d', { ascending: false }).limit(25);
  const { data: analysis } = await supabase.from('review_analysis').select('body,updated_at').limit(1).maybeSingle();
  const { data: lastRow } = await supabase.from('products').select('ty_reviews_synced_at').not('ty_reviews_synced_at', 'is', null).order('ty_reviews_synced_at', { ascending: false }).limit(1).maybeSingle();
  const lastSync = lastRow?.ty_reviews_synced_at;
  const daysAgo = lastSync ? Math.floor((Date.now() - new Date(lastSync).getTime()) / 86400000) : null;

  const total = (dist || []).length;
  const cnt = (r) => (dist || []).filter((x) => x.rating === r).length;
  const avg = total ? (dist.reduce((s, x) => s + (x.rating || 0), 0) / total) : null;
  const neg3 = (dist || []).filter((x) => x.rating <= 3).length;

  return (
    <>
      <h1 className="h1">Trendyol ürün yorumları</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Her gün otomatik senkronlanır ({total} yorum) — yeni yorumlar ve ürün puanları Trendyol'dan kendiliğinden gelir. Olumsuz yorum temaları = ürün açıklaması, görsel, paketleme ve konumlandırma için en doğrudan iyileştirme sinyali.{lastSync && <> Son güncelleme: {new Date(lastSync).toLocaleDateString('tr-TR')} ({daysAgo === 0 ? 'bugün' : `${daysAgo} gün önce`}).</>}</p>

      {total === 0 ? (
        <div className="card"><p className="sub">Henüz yorum verisi yok — günlük otomatik senkron ilk çalışmasında dolacak.</p></div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Toplam yorum</p><p className="v">{num(total)}</p></div>
            <div className="mc"><p className="l">Ortalama puan</p><p className="v" style={{ color: avg >= 4 ? '#16a34a' : '#d97706' }}>{avg?.toFixed(2)} <span style={{ fontSize: 13 }}>{star(avg)}</span></p></div>
            <div className="mc"><p className="l">5 yıldız</p><p className="v" style={{ color: '#16a34a' }}>%{Math.round(cnt(5) / total * 100)}</p></div>
            <div className="mc"><p className="l">≤3 yıldız (incele)</p><p className="v" style={{ color: '#d97706' }}>%{Math.round(neg3 / total * 100)}</p></div>
          </div>

          <AutoAdvice initialBody={analysis?.body} initialUpdatedAt={analysis?.updated_at} endpoint="/api/review-analysis" title="🛠 Olumsuz yorum aksiyon planı" />

          <div className="card">
            <h2>Puan dağılımı</h2>
            {[5, 4, 3, 2, 1].map((r) => (
              <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '3px 0' }}>
                <span style={{ width: 30, fontSize: 13, color: '#78716c' }}>{r}★</span>
                <div style={{ flex: 1, height: 14, background: '#f5f5f4', borderRadius: 7, overflow: 'hidden', maxWidth: 360 }}>
                  <div style={{ width: `${Math.round(cnt(r) / total * 100)}%`, height: 14, background: r >= 4 ? '#16a34a' : r === 3 ? '#d97706' : '#dc2626' }} />
                </div>
                <span style={{ fontSize: 12.5, color: '#57534e', width: 70 }}>{num(cnt(r))} (%{Math.round(cnt(r) / total * 100)})</span>
              </div>
            ))}
          </div>

          {fewReviews?.length > 0 && (
            <div className="card" style={{ background: '#fffbeb', border: '1px solid #fde68a' }}>
              <h2>⚠️ Az yorumlu ürünler — yorum çalışması yapılmalı</h2>
              <p className="sub" style={{ margin: '0 0 8px' }}>Son 30 günde satışı olduğu halde 15'ten az yorumu olan ürünler. Sosyal kanıt eksik: satış sonrası yorum daveti, yorum kampanyası veya hediye çeki çalışması yapılmalı. (Görev "Yapılacak işler"e eklendi.)</p>
              <table>
                <thead><tr><th>Ürün</th><th className="right">Satış (30g)</th><th className="right">Yorum</th><th className="right">Puan</th><th></th></tr></thead>
                <tbody>
                  {fewReviews.map((p) => (
                    <tr key={p.id}>
                      <td><a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{p.title.split('/')[0].trim().slice(0, 40)}</a></td>
                      <td className="right">{num(p.sales_units_30d)}</td>
                      <td className="right" style={{ fontWeight: 600, color: '#d97706' }}>{p.ty_review_count ?? 0}</td>
                      <td className="right" style={{ color: '#78716c' }}>{p.ty_avg_rating ? Number(p.ty_avg_rating).toFixed(2) : '—'}</td>
                      <td style={{ fontSize: 11, fontWeight: 600, color: '#d97706', whiteSpace: 'nowrap' }}>Yorum çalışması yapılmalı</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {lowProds?.length > 0 && (
            <div className="card">
              <h2>En düşük puanlı ürünler (≥5 yorum)</h2>
              <table>
                <thead><tr><th>Ürün</th><th className="right">Puan</th><th className="right">Yorum</th></tr></thead>
                <tbody>
                  {lowProds.filter((p) => p.ty_avg_rating != null).map((p) => (
                    <tr key={p.id}>
                      <td><a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{p.title.split('/')[0].trim().slice(0, 40)}</a></td>
                      <td className="right" style={{ color: p.ty_avg_rating < 4 ? '#dc2626' : '#78716c', fontWeight: 500 }}>{Number(p.ty_avg_rating).toFixed(2)} {star(p.ty_avg_rating)}</td>
                      <td className="right" style={{ color: '#78716c' }}>{p.ty_review_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="card">
            <h2>Olumsuz yorumlar (≤3★) — içerik/operasyon iyileştirme için</h2>
            <p className="sub" style={{ margin: '0 0 8px' }}>Tekrar eden temalar: doku/topaklanma & beyaz iz, parfüm, cilt tipi konumlandırma uyumsuzluğu, paketleme/kargo. Açıklama + görsel + paketlemede bunları gider.</p>
            {(neg || []).map((r, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid #f5f5f4' }}>
                <span style={{ color: r.rating <= 2 ? '#dc2626' : '#d97706', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{r.rating}★</span>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 13, color: '#1c1917' }}>{r.body}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{r.product_title?.split('/')[0].trim().slice(0, 40)}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
