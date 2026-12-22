import { createClient } from '../../lib/supabase/server';
import ContentStatus from './ContentStatus';

export const dynamic = 'force-dynamic';

export default async function Icerik() {
  const supabase = createClient();
  const { data: qs } = await supabase
    .from('serp_questions').select('id,keyword,question,status').order('keyword', { ascending: true }).order('id', { ascending: true });

  const kapali = (s) => s === 'Eklendi' || s === 'İptal';
  const acik = (qs || []).filter((q) => !kapali(q.status));
  const biten = (qs || []).filter((q) => kapali(q.status));

  const grupla = (list) => {
    const by = {};
    for (const q of list) (by[q.keyword] ||= []).push(q);
    return Object.entries(by);
  };

  const Satir = ({ q, soluk }) => (
    <div className="row" key={q.id} style={{ opacity: soluk ? 0.6 : 1 }}>
      <span style={{ color: '#a8a29e', fontSize: 13, flexShrink: 0 }}>?</span>
      <p className="title" style={{ flex: 1, fontWeight: 400, textDecoration: q.status === 'İptal' ? 'line-through' : 'none' }}>{q.question}</p>
      <ContentStatus id={q.id} status={q.status} />
    </div>
  );

  return (
    <>
      <h1 className="h1">İçerik Fırsatları</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Google'da müşterilerin gerçekten sorduğu sorular (People Also Ask). Açıklama ve SSS'ye eklemek
        hem SEO'yu güçlendirir hem dönüşümü artırır, hem müşteri sorularını azaltır.
        Bir soruyu işledikçe "Eklendi" işaretle — alta iner ve sonraki tavsiyelerde tekrar önerilmez.
      </p>

      {grupla(acik).map(([kw, list]) => (
        <div className="card" key={kw}>
          <h2 style={{ textTransform: 'capitalize' }}>{kw}</h2>
          {list.map((q) => <Satir key={q.id} q={q} />)}
        </div>
      ))}

      {acik.length === 0 && (qs || []).length > 0 && (
        <div className="card"><p className="sub">Tüm sorular işlendi 🎉 — aylık tarama yenilerini getirecek.</p></div>
      )}
      {(!qs || qs.length === 0) && <div className="card"><p className="sub">Henüz soru çekilmedi.</p></div>}

      {biten.length > 0 && (
        <div className="card">
          <h2>İşlem yapılanlar · {biten.length}</h2>
          {grupla(biten).map(([kw, list]) => (
            <div key={kw} style={{ marginBottom: 8 }}>
              <p style={{ margin: '6px 0 2px', fontSize: 12, fontWeight: 600, color: '#a8a29e', textTransform: 'capitalize' }}>{kw}</p>
              {list.map((q) => <Satir key={q.id} q={q} soluk />)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
