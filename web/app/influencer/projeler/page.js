import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import DeleteCampaignButton from './DeleteCampaignButton';
import { duplicateCampaign, setCampaignStatus } from '../portalActions';
import { CAMPAIGN_STATUS, COLLAB, STATUS_COLOR, tl, tarih } from '../portalLabels';
import { projectUrl } from '../announceEmail';
import { BRAND } from '../../../lib/brand';

export const dynamic = 'force-dynamic';

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917', textDecoration: 'none' };
const btnPrimary = { ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff' };

function StatusButton({ id, status, children, style }) {
  return (
    <form action={setCampaignStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button style={style || btn}>{children}</button>
    </form>
  );
}

export default async function Projeler() {
  const supabase = createClient();
  const { data: campaigns } = await supabase.from('campaigns').select('*').order('created_at', { ascending: false });
  const { data: apps } = await supabase.from('campaign_applications').select('id,campaign_id,status');
  // Silme onayında söylenecek mesaj sayısı (yalnız taslak projeler için gerekir)
  const draftIds = new Set((campaigns || []).filter((c) => c.status === 'draft').map((c) => c.id));
  const appCampaign = new Map((apps || []).filter((a) => draftIds.has(a.campaign_id)).map((a) => [a.id, a.campaign_id]));
  const { data: msgs } = appCampaign.size
    ? await supabase.from('application_messages').select('application_id').in('application_id', [...appCampaign.keys()])
    : { data: [] };
  const msgCount = {};
  for (const m of msgs || []) { const cid = appCampaign.get(m.application_id); msgCount[cid] = (msgCount[cid] || 0) + 1; }
  const counts = {};
  for (const a of apps || []) {
    const c = (counts[a.campaign_id] ||= { total: 0, applied: 0, approved: 0 });
    c.total += 1;
    if (a.status === 'applied') c.applied += 1;
    if (!['applied', 'waitlist', 'rejected', 'cancelled'].includes(a.status)) c.approved += 1;
  }
  const waiting = (apps || []).filter((a) => a.status === 'applied').length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <h1 className="h1" style={{ margin: 0 }}>İş birliği projeleri</h1>
        <Link href="/influencer/projeler/yeni" style={{ ...btnPrimary, marginLeft: 'auto', padding: '8px 16px', fontSize: 13.5 }}>+ Yeni proje</Link>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>
        Yayındaki projeler portalda ({BRAND.portalHost}) yalnız giriş yapan, onaylı içerik üreticilerine görünür. Taslaklar ve kapananlar görünmez.
      </p>

      {!campaigns?.length && (
        <div className="card"><p className="sub" style={{ margin: 0 }}>Henüz proje yok. “Yeni proje” ile ilkini oluştur; taslak olarak kaydedilir, sen yayınlayana kadar kimse görmez.</p></div>
      )}

      {(campaigns || []).map((c) => {
        const n = counts[c.id] || { total: 0, applied: 0, approved: 0 };
        return (
          <div key={c.id} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 15 }}>{c.title}</b>
              <span style={{ fontSize: 12, fontWeight: 700, color: STATUS_COLOR[c.status] }}>● {CAMPAIGN_STATUS[c.status]}</span>
            </div>
            <p className="sub" style={{ margin: '4px 0 10px', fontSize: 13 }}>
              {COLLAB[c.collab_type]}{c.collab_type === 'paid' && c.fee_amount ? ` · ${tl(c.fee_amount)}` : ''}
              {c.platforms?.length ? ` · ${c.platforms.join(', ')}` : ''}
              {c.quota ? ` · kontenjan ${c.quota}` : ''}
              {c.apply_deadline ? ` · son başvuru ${tarih(c.apply_deadline)}` : ''}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Link href={`/influencer/basvurular?proje=${c.id}`} style={btn}>
                Başvurular: {n.total}{n.applied ? ` (${n.applied} bekliyor)` : ''}{c.quota ? ` · onaylı ${n.approved}/${c.quota}` : ''}
              </Link>
              <Link href={`/influencer/projeler/${c.id}`} style={btn}>Düzenle</Link>
              {c.status !== 'draft' && (
                <a href={projectUrl(c.id)} target="_blank" rel="noreferrer" style={btn} title="Portaldaki proje sayfası (giriş gerekir)">Portalda gör ↗</a>
              )}
              <form action={duplicateCampaign}>
                <input type="hidden" name="id" value={c.id} />
                <button style={btn}>Kopyala</button>
              </form>
              {c.status !== 'open' && <StatusButton id={c.id} status="open" style={btnPrimary}>{c.status === 'closed' ? 'Yeniden yayınla' : 'Yayınla'}</StatusButton>}
              {c.status === 'open' && <Link href={`/influencer/projeler/${c.id}/duyur`} style={btnPrimary}>Gruba duyur</Link>}
              {c.status === 'open' && <StatusButton id={c.id} status="closed">Başvuruya kapat</StatusButton>}
              {c.status !== 'draft' && <StatusButton id={c.id} status="draft">Taslağa al</StatusButton>}
              {c.status === 'draft' && <DeleteCampaignButton id={c.id} title={c.title} applications={n.total} messages={msgCount[c.id] || 0} />}
            </div>
          </div>
        );
      })}
    </>
  );
}
