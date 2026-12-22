import { createClient } from '../../../lib/supabase/server';
import { computeScores, LEVELS, ELITE, SCORE_PARTS } from '../scoring';
import { PORTAL_URL } from '../announceEmail';

export const dynamic = 'force-dynamic';

// Seviye açıklama sayfası: rozetler buraya bağlanır. Influencer'lar aynı anlatımı portalda /seviye'de görür.
export default async function Seviyeler() {
  const supabase = createClient();
  const { data: apps } = await supabase.from('campaign_applications')
    .select('id,influencer_id,status,shipped_at,delivered_at,campaigns(delivery_days)');
  const appIds = (apps || []).map((a) => a.id);
  const { data: dels } = appIds.length
    ? await supabase.from('application_deliverables').select('application_id,url,status,feedback,created_at').in('application_id', appIds)
    : { data: [] };
  const { data: worked } = await supabase.from('influencers').select('id,worked').eq('worked', true);
  const { count: total } = await supabase.from('influencers').select('id', { count: 'exact', head: true })
    .or('portal_status.is.null,portal_status.neq.deleted');

  const scores = computeScores(apps || [], dels || [], worked || []);
  const counts = Object.fromEntries(LEVELS.map((l) => [l.key, 0]));
  let elite = 0;
  for (const s of scores.values()) {
    counts[s.level] += 1;
    if (s.elite) elite += 1;
  }
  counts.kesifci = Math.max(0, (total || 0) - LEVELS.slice(1).reduce((n, l) => n + counts[l.key], 0));

  return (
    <div className="lv-page">
      <h1 className="h1" style={{ marginBottom: 6 }}>Seviyeler</h1>
      <p className="sub" style={{ maxWidth: 720 }}>
        Her içerik üreticisinin seviyesi kendi iş geçmişimizden otomatik hesaplanır; elle atanmaz.
        Influencer'lar aynı açıklamayı portalda kendi seviyeleriyle birlikte görür (<a href={`${PORTAL_URL}/seviye`} target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>portaldaki sayfa ↗</a>).
      </p>

      <ol className="lv-ladder">
        {LEVELS.map((l) => (
          <li key={l.key} className="lv-step" style={{ '--lv': l.color, '--lv-bg': l.bg }}>
            <span className="lv-num">{l.n}</span>
            <div>
              <b className="lv-name">{l.label}</b>
              <p className="lv-desc">{l.desc}</p>
              <p className="lv-need">Şart: {l.need}</p>
            </div>
            <span className="lv-count"><b>{counts[l.key].toLocaleString('tr-TR')}</b> kişi</span>
          </li>
        ))}
      </ol>

      <div className="lv-elite" id="elit">
        <span className="cr-badge elite">{ELITE.label}</span>
        <div>
          <p className="lv-desc">{ELITE.desc}</p>
          <p className="lv-need">Şart: {ELITE.need} · şu an <b>{elite}</b> kişi</p>
        </div>
      </div>

      <h2 className="lv-h2">Skor nasıl hesaplanır?</h2>
      <p className="sub" style={{ maxWidth: 720 }}>0–100 arası; yalnız en az bir işi olan kişide hesaplanır. Üç bileşenin ağırlıklı ortalamasıdır.</p>
      <div className="lv-parts">
        {SCORE_PARTS.map((p) => (
          <div key={p.key} className="lv-part">
            <div className="lv-part-top"><b>{p.label}</b><span>%{p.weight}</span></div>
            <span className="lv-bar"><span style={{ width: `${p.weight * 2.5}%` }} /></span>
            <p>{p.tip}</p>
          </div>
        ))}
      </div>
      <p className="sub" style={{ marginTop: 14 }}>
        Tamamlanan iş = yayınlandı ya da tamamlandı durumundaki başvuru. Portaldan önce çalıştığımız (“Çalıştık” işaretli) kişiye bir iş sayılır.
        Hız, ürün ulaştıktan sonra ilk içeriğin gelme süresine bakar; projenin teslim süresini aşan her gün 12 puan düşürür.
      </p>
    </div>
  );
}
