import { createClient } from '../../lib/supabase/server';
import ReviewReply from './ReviewReply';
import AutoAdvice from '../AutoAdvice';

export const dynamic = 'force-dynamic';

const stars = (n) => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));

export default async function Yorumlar() {
  const supabase = createClient();
  const { data } = await supabase.from('reviews').select('*').eq('source', 'web').order('rank', { ascending: true });
  const revs = data || [];
  const dusuk = revs.filter((r) => (r.rating || 5) <= 3).length;
  const { data: analiz } = await supabase.from('web_review_analysis').select('body,updated_at').limit(1).maybeSingle();

  return (
    <>
      <h1 className="h1">Müşteri yorumları (web)</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Judge.me'den son yorumlar — düşük yıldızlılar önce. AI cevap taslağı üret, düzenle ve doğrudan Judge.me'de yayınla.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Listelenen yorum</p><p className="v">{revs.length}</p></div>
        <div className="mc"><p className="l">Düşük yıldız (≤3)</p><p className="v" style={{ color: dusuk ? '#dc2626' : '#16a34a' }}>{dusuk}</p></div>
      </div>

      <AutoAdvice initialBody={analiz?.body} initialUpdatedAt={analiz?.updated_at}
        endpoint="/api/web-review-analysis" title="🧭 Yorum analizi — ortak noktalar & iyileştirmeler" />

      <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
        <p className="sub" style={{ margin: 0, color: '#166534' }}>✓ Cevaplar Judge.me API'si üzerinden <b>doğrudan yayınlanıyor</b> — yorumu Judge.me'de aramana gerek yok, buradan "🚀 Judge.me'de yayınla" de, yorumun altında herkese açık görünür. Doğrulamak için ürün adına tıkla (canlı sayfada cevabı görürsün).</p>
      </div>

      <div className="card">
        <h2>Yorumlar</h2>
        {revs.map((r) => {
          const low = (r.rating || 5) <= 3;
          return (
            <div key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid #f5f5f4' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ color: low ? '#dc2626' : '#d97706', fontSize: 14, letterSpacing: 1 }}>{stars(r.rating)}</span>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{r.reviewer || 'Müşteri'}</span>
                {r.product_handle
                  ? <a href={`https://mineaderm.com/products/${r.product_handle}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#2563eb' }}>{r.product_title} ↗</a>
                  : <span style={{ fontSize: 12, color: '#a8a29e' }}>{r.product_title}</span>}
                <span style={{ marginLeft: 'auto', fontSize: 12, color: '#a8a29e' }}>{r.created_at_review?.slice(0, 10)}</span>
              </div>
              {r.body && <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#1c1917' }}>{r.body}</p>}
              <ReviewReply review={{ reviewId: r.review_id, rating: r.rating, body: r.body, reviewer: r.reviewer, product: r.product_title }} />
            </div>
          );
        })}
      </div>
    </>
  );
}
