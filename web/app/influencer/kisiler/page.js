import { createClient } from '../../../lib/supabase/server';
import InfluencerBrowser from '../InfluencerBrowser';
import BriefGenerator from '../BriefGenerator';
import { computeScores } from '../scoring';
import { BRAND } from '../../../lib/brand';

export const dynamic = 'force-dynamic';

export default async function Influencer() {
  const supabase = createClient();
  // Supabase tek sorguda en çok 1000 satır döner — sayfalayarak tüm kayıtları al.
  const list = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from('influencers').select('*')
      .or('portal_status.is.null,portal_status.neq.deleted') // silinmiş (anonim) hesaplar listede görünmez
      .order('submitted_at', { ascending: false }).order('id').range(from, from + 999);
    list.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const { data: prods } = await supabase.from('products').select('title').order('sales_revenue_365d', { ascending: false, nullsFirst: false });
  const { data: notesAll } = await supabase.from('influencer_notes').select('*').order('created_at', { ascending: false });
  const notesByInf = {};
  for (const n of (notesAll || [])) (notesByInf[n.influencer_id] ||= []).push(n);
  const { data: contentsAll } = await supabase.from('influencer_contents').select('*').order('content_date', { ascending: false, nullsFirst: false });
  const contentsByInf = {};
  for (const c of (contentsAll || [])) (contentsByInf[c.influencer_id] ||= []).push(c);

  // Doğrudan teklif için yayındaki/kapalı projeler (taslak hariç)
  const { data: offerCampaigns } = await supabase.from('campaigns').select('id,title,status,collab_type,fee_amount').neq('status', 'draft').order('created_at', { ascending: false });

  // Üretici skoru/seviyesi (başvurular sayfasıyla aynı hesap) ve teklif gönderilenler
  const { data: apps } = await supabase.from('campaign_applications')
    .select('id,influencer_id,status,shipped_at,delivered_at,offered_at,campaigns(delivery_days)');
  const appIds = (apps || []).map((a) => a.id);
  const { data: dels } = appIds.length
    ? await supabase.from('application_deliverables').select('application_id,url,status,feedback,created_at').in('application_id', appIds)
    : { data: [] };
  const scoreMap = computeScores(apps || [], dels || [], list);
  const scores = {};
  for (const [id, s] of scoreMap) if (s.score != null || s.level !== 'kesifci') scores[id] = s;
  const offeredIds = [...new Set((apps || []).filter((a) => a.offered_at).map((a) => a.influencer_id))];
  // Primy artık kullanılmıyor (21 Ara 2026): son CSV tarihi, "güncellenmedi" ikazı ve yükleme düğmesi kaldırıldı.
  // UploadCsv bileşeni ve /api/influencer-upload kodda duruyor; gerekirse buraya geri eklenir.

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <h1 className="h1" style={{ margin: 0 }}>İçerik üreticileri</h1>
      </div>

      {list.length === 0
        ? <div className="card"><p className="sub">Henüz başvuru içe aktarılmadı.</p></div>
        : <InfluencerBrowser influencers={list} products={prods || []} notesByInf={notesByInf} contentsByInf={contentsByInf}
            offerCampaigns={offerCampaigns || []} scores={scores} offeredIds={offeredIds} />}

      {BRAND.ai && <div style={{ marginTop: 20 }}>
        <BriefGenerator productTitles={(prods || []).map((p) => (p.title || '').split('/')[0].trim()).slice(0, 60)} />
      </div>}
      <p className="sub" style={{ marginTop: 8 }}>Kaynak: {BRAND.requestForm ? <>web formu (<a href={BRAND.requestForm} target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>iş birliği talep sayfası</a>), </> : null}portal kayıtları ve elle eklenenler. Etkileşim oranı bizim ölçümümüz: Instagram son gönderilerinin ortalama beğenisi ÷ takipçi.</p>
    </>
  );
}
