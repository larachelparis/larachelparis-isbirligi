import { createClient } from '../../lib/supabase/server';
import AutoAdvice from '../AutoAdvice';
import AnswerBox from './AnswerBox';

export const dynamic = 'force-dynamic';

const ST = {
  WAITING_FOR_ANSWER: ['Yanıt bekliyor', '#fffbeb', '#d97706'],
  ANSWERED: ['Yanıtlandı', '#f0fdf4', '#16a34a'],
};

export default async function Sorular() {
  const supabase = createClient();
  const { data: qs } = await supabase
    .from('questions').select('*, products(title)').order('asked_at', { ascending: false });
  const { data: insights } = await supabase.from('question_insights').select('body,updated_at').limit(1).maybeSingle();

  const list = qs || [];
  const bekleyen = list.filter((q) => q.status === 'WAITING_FOR_ANSWER');

  // ürün bazında soru yoğunluğu — çok soru = ürün sayfasında eksik bilgi sinyali
  const byProd = {};
  for (const q of list) {
    const key = (q.products?.title || 'Ürün eşleşmedi').split('/')[0].trim();
    byProd[key] = byProd[key] || { total: 0, waiting: 0 };
    byProd[key].total += 1;
    if (q.status === 'WAITING_FOR_ANSWER') byProd[key].waiting += 1;
  }
  const topProds = Object.entries(byProd).sort((a, b) => b[1].total - a[1].total).slice(0, 10);

  return (
    <>
      <h1 className="h1">Müşteri soruları</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Trendyol API'den · <b>hibrit mod:</b> AI taslak üretir, sen düzenler ve onaylarsın — onaysız hiçbir yanıt gönderilmez. 9 saatten hızlı yanıt, satıcı puanı ve görünürlüğü artırır.
      </p>

      <div className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="mc"><p className="l">Yanıt bekleyen</p><p className="v" style={{ color: bekleyen.length ? '#d97706' : '#16a34a' }}>{bekleyen.length}</p></div>
        <div className="mc"><p className="l">Toplam soru (6 ay)</p><p className="v">{list.length}</p></div>
        <div className="mc"><p className="l">Soru alan ürün</p><p className="v">{Object.keys(byProd).length}</p></div>
      </div>

      {topProds.length > 0 && (
        <div className="card">
          <h2>En çok soru alan ürünler</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Çok soru = ürün sayfasında eksik/bulunamayan bilgi. Bu ürünlerin açıklama ve A+ içeriği önce düzeltilmeli.</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Soru</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Bekleyen</th>
            </tr></thead>
            <tbody>
              {topProds.map(([title, s]) => (
                <tr key={title} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0' }}>{title.slice(0, 50)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{s.total}</td>
                  <td style={{ textAlign: 'right', color: s.waiting ? '#d97706' : '#a8a29e' }}>{s.waiting || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AutoAdvice initialBody={insights?.body} initialUpdatedAt={insights?.updated_at} endpoint="/api/question-insights" title="📚 Sorulardan içerik önerileri (AI)" />

      <div className="card">
        <h2>Sorular · bekleyenler önce</h2>
        {[...bekleyen, ...list.filter((q) => q.status !== 'WAITING_FOR_ANSWER')].map((q) => {
          const s = ST[q.status] || ['—', '#f5f5f4', '#78716c'];
          return (
            <div key={q.id} className="q-row" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid #f5f5f4' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="title" style={{ margin: 0 }}>{q.question_text}</p>
                <p className="sub" style={{ margin: '2px 0 0' }}>{q.products?.title}{q.asked_at ? ` · ${new Date(q.asked_at).toLocaleDateString('tr-TR')}` : ''}</p>
                {q.answer_text && <p className="sub" style={{ margin: '4px 0 0', color: '#16a34a' }}>Yanıt: {q.answer_text}</p>}
                {q.status === 'WAITING_FOR_ANSWER' && <AnswerBox id={q.id} />}
              </div>
              <span className="chip" style={{ background: s[1], color: s[2], flexShrink: 0 }}>{s[0]}</span>
            </div>
          );
        })}
        {list.length === 0 && <p className="sub">Henüz soru yok.</p>}
      </div>
    </>
  );
}
