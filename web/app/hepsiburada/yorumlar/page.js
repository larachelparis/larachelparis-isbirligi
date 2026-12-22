import { createClient } from '../../../lib/supabase/server';
import { num } from '../../../lib/ui';
import AutoAdvice from '../../AutoAdvice';
import UploadHbReviews from './UploadHbReviews';

export const dynamic = 'force-dynamic';

const star = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

export default async function HbYorumlar() {
  const supabase = createClient();
  const { data: dist } = await supabase.from('reviews').select('rating').eq('source', 'hepsiburada');
  const { data: neg } = await supabase.from('reviews').select('rating,body,product_title,created_at_review').eq('source', 'hepsiburada').lte('rating', 3).not('body', 'is', null).order('rating', { ascending: true }).limit(40);
  const { data: analysis } = await supabase.from('hb_review_analysis').select('body,updated_at').limit(1).maybeSingle();

  const rated = (dist || []).filter((x) => x.rating != null);
  const total = (dist || []).length;
  const cnt = (r) => rated.filter((x) => x.rating === r).length;
  const avg = rated.length ? (rated.reduce((s, x) => s + (x.rating || 0), 0) / rated.length) : null;
  const neg3 = rated.filter((x) => x.rating <= 3).length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h1 className="h1" style={{ margin: 0 }}>Hepsiburada ürün yorumları</h1>
        <div style={{ marginLeft: 'auto' }}><UploadHbReviews /></div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada'nın yorum API'si yok — yorumları <b>Hepsiburada Satıcı Paneli → Değerlendirmeler</b> ekranından Excel/CSV olarak indirip buraya yükle. Sütunlar otomatik algılanır; aynı dosyayı tekrar yüklemek kayıt çiftlemez. Olumsuz yorum temaları = açıklama, görsel ve paketleme için en doğrudan iyileştirme sinyali.</p>

      {total === 0 ? (
        <div className="card">
          <p className="sub" style={{ margin: 0 }}>Henüz HB yorumu yüklenmedi. Yukarıdan "Değerlendirmeler Excel/CSV yükle" ile başlat. Dosyada ürün adı, puan, yorum ve tarih sütunları olması yeterli (adları farklı olabilir, otomatik eşleşir).</p>
        </div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Toplam yorum</p><p className="v">{num(total)}</p></div>
            <div className="mc"><p className="l">Ortalama puan</p><p className="v" style={{ color: avg >= 4 ? '#16a34a' : '#d97706' }}>{avg != null ? avg.toFixed(2) : '—'} {avg != null && <span style={{ fontSize: 13 }}>{star(avg)}</span>}</p></div>
            <div className="mc"><p className="l">5 yıldız</p><p className="v" style={{ color: '#16a34a' }}>{rated.length ? `%${Math.round(cnt(5) / rated.length * 100)}` : '—'}</p></div>
            <div className="mc"><p className="l">≤3 yıldız (incele)</p><p className="v" style={{ color: '#d97706' }}>{rated.length ? `%${Math.round(neg3 / rated.length * 100)}` : '—'}</p></div>
          </div>

          <AutoAdvice initialBody={analysis?.body} initialUpdatedAt={analysis?.updated_at} endpoint="/api/hb-review-analysis" title="🛠 Olumsuz yorum aksiyon planı" />

          {rated.length > 0 && (
            <div className="card">
              <h2>Puan dağılımı</h2>
              {[5, 4, 3, 2, 1].map((r) => (
                <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '3px 0' }}>
                  <span style={{ width: 30, fontSize: 13, color: '#78716c' }}>{r}★</span>
                  <div style={{ flex: 1, height: 14, background: '#f5f5f4', borderRadius: 7, overflow: 'hidden', maxWidth: 360 }}>
                    <div style={{ width: `${Math.round(cnt(r) / rated.length * 100)}%`, height: 14, background: r >= 4 ? '#16a34a' : r === 3 ? '#d97706' : '#dc2626' }} />
                  </div>
                  <span style={{ fontSize: 12.5, color: '#57534e', width: 70 }}>{num(cnt(r))} (%{Math.round(cnt(r) / rated.length * 100)})</span>
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <h2>Olumsuz yorumlar (≤3★) — içerik/operasyon iyileştirme için</h2>
            {(neg || []).length === 0 && <p className="sub" style={{ margin: 0 }}>Puanlı olumsuz yorum yok (yüklenen dosyada puan sütunu olmayabilir).</p>}
            {(neg || []).map((r, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid #f5f5f4' }}>
                <span style={{ color: r.rating <= 2 ? '#dc2626' : '#d97706', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{r.rating}★</span>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 13, color: '#1c1917' }}>{r.body}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{(r.product_title || '').split('/')[0].trim().slice(0, 45)}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
