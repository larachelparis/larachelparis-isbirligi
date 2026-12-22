import { createClient } from '../../../lib/supabase/server';
import DecisionForm from './DecisionForm';

export const dynamic = 'force-dynamic';

const STATUS = { pending: 'Bekliyor', approved: 'Onaylandı · silindi', rejected: 'Reddedildi', cancelled: 'Kişi geri çekti' };
const ACTIVE = ['approved', 'shipped', 'delivered', 'content_submitted', 'revision', 'content_approved'];
const fmt = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '—');

// Portaldan gelen hesap silme talepleri. Onay = anonimleştirme + giriş hesabını silme (panel_approve_deletion).
export default async function SilmeTalepleri() {
  const supabase = createClient();
  const { data: list } = await supabase.from('influencer_deletion_requests')
    .select('id,influencer_id,display_name,email,reason,status,requested_at,decided_at,admin_note')
    .order('requested_at', { ascending: false }).limit(200);
  const rows = list || [];
  const pending = rows.filter((r) => r.status === 'pending');
  const done = rows.filter((r) => r.status !== 'pending');

  const ids = pending.map((r) => r.influencer_id).filter(Boolean);
  const { data: apps } = ids.length
    ? await supabase.from('campaign_applications').select('influencer_id,status').in('influencer_id', ids)
    : { data: [] };
  const activeBy = {};
  const doneBy = {};
  for (const a of apps || []) {
    if (ACTIVE.includes(a.status)) activeBy[a.influencer_id] = (activeBy[a.influencer_id] || 0) + 1;
    if (['published', 'completed'].includes(a.status)) doneBy[a.influencer_id] = (doneBy[a.influencer_id] || 0) + 1;
  }

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 6 }}>Hesap silme talepleri</h1>
      <p className="sub" style={{ maxWidth: 760 }}>
        Influencer'lar portalda (Profilim › Hesap silme talebi) hesaplarını silmek isteyebilir. Onaylarsan ad, iletişim, adres ve sosyal medya
        bilgileri silinir, portal giriş hesabı kapanır. İş birliği geçmişi, ödeme ve faturalar kişisiz olarak kalır. Onay geri alınamaz; yasal yanıt süresi 30 gün.
      </p>

      <h2 className="del-h2">Bekleyen ({pending.length})</h2>
      {!pending.length && <div className="card"><p className="sub" style={{ margin: 0 }}>Bekleyen talep yok.</p></div>}
      <div className="del-grid">
        {pending.map((r) => (
          <article key={r.id} className="card del-card">
            <div className="del-top">
              <b>{r.display_name || '(adsız)'}</b>
              <span className="del-when">{fmt(r.requested_at)}</span>
            </div>
            <div className="del-meta">{r.email || '—'}</div>
            <div className="del-meta">
              {doneBy[r.influencer_id] || 0} tamamlanan iş
              {activeBy[r.influencer_id] ? <span className="del-warn"> · {activeBy[r.influencer_id]} süren iş birliği var</span> : null}
            </div>
            {r.reason && <p className="del-reason">“{r.reason}”</p>}
            <DecisionForm id={r.id} />
          </article>
        ))}
      </div>

      {done.length > 0 && (
        <>
          <h2 className="del-h2">Geçmiş</h2>
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="del-table">
              <thead><tr><th>Kişi</th><th>Talep</th><th>Sonuç</th><th>Karar</th><th>Not</th></tr></thead>
              <tbody>
                {done.map((r) => (
                  <tr key={r.id}>
                    <td>{r.display_name || '—'}</td>
                    <td>{fmt(r.requested_at)}</td>
                    <td>{STATUS[r.status]}</td>
                    <td>{fmt(r.decided_at)}</td>
                    <td>{r.admin_note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
