import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import { fetchInfluencers, fetchGroups, MIGRATION_NOTE } from '../groupData';
import { resolveGroup, toRecipients, describeCriteria } from '../groupCriteria';
import { tarih } from '../portalLabels';

export const dynamic = 'force-dynamic';

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917', textDecoration: 'none' };
const btnPrimary = { ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff' };
const n = (v) => Number(v).toLocaleString('tr-TR');

export default async function Gruplar() {
  const supabase = createClient();
  const [{ groups, members, missing }, influencers, { data: open }] = await Promise.all([
    fetchGroups(supabase),
    fetchInfluencers(supabase),
    supabase.from('campaigns').select('id,title').eq('status', 'open').order('published_at', { ascending: false }),
  ]);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <h1 className="h1" style={{ margin: 0 }}>Influencer grupları</h1>
        {!missing && <Link href="/influencer/gruplar/yeni" style={{ ...btnPrimary, marginLeft: 'auto', padding: '8px 16px', fontSize: 13.5 }}>+ Yeni grup</Link>}
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>
        Grup, kaydettiğin kriterdir: üyeler her açılışta ve her gönderimden önce güncel listeden yeniden hesaplanır.
        Elle eklediğin ve çıkardığın kişiler kriterden bağımsız korunur. Grup oluşturmak e-posta göndermez.
      </p>

      {missing && <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}><p style={{ margin: 0, fontSize: 13.5 }}>{MIGRATION_NOTE}</p></div>}

      {!missing && !groups.length && (
        <div className="card"><p className="sub" style={{ margin: 0 }}>Henüz grup yok. “Yeni grup” ile kriterleri gir, çıkan listeyi bir isimle kaydet.</p></div>
      )}

      {groups.map((g) => {
        const list = resolveGroup(influencers, g.criteria, members.filter((m) => m.group_id === g.id));
        const { recipients, noEmail, optedOut } = toRecipients(list);
        const manual = members.filter((m) => m.group_id === g.id);
        const inc = manual.filter((m) => m.mode === 'include').length;
        const exc = manual.length - inc;
        return (
          <div key={g.id} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 15 }}>{g.name}</b>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#16a34a' }}>{n(list.length)} kişi</span>
              <span className="sub" style={{ fontSize: 12.5 }}>· {n(recipients.length)} adrese gönderilebilir</span>
            </div>
            <p className="sub" style={{ margin: '4px 0 4px', fontSize: 13 }}>{describeCriteria(g.criteria)}</p>
            <p className="sub" style={{ margin: '0 0 10px', fontSize: 12.5 }}>
              {[inc ? `${inc} kişi elle eklendi` : null, exc ? `${exc} kişi elle çıkarıldı` : null,
                noEmail ? `${n(noEmail)} kişinin e-postası yok` : null, optedOut ? `${n(optedOut)} kişi e-posta istemiyor` : null,
                `kaydedilirken ${n(g.member_count)} kişiydi`, `güncelleme ${tarih(g.updated_at)}`].filter(Boolean).join(' · ')}
              {g.note ? ` · Not: ${g.note}` : ''}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Link href={`/influencer/gruplar/${g.id}`} style={btn}>Düzenle</Link>
              {(open || []).map((c) => (
                <Link key={c.id} href={`/influencer/projeler/${c.id}/duyur?grup=${g.id}`} style={btn}>“{c.title}” projesini duyur</Link>
              ))}
            </div>
          </div>
        );
      })}

      {!missing && groups.length > 0 && !(open || []).length && (
        <p className="sub" style={{ fontSize: 13 }}>Şu an yayında proje yok. Bir projeyi yayınladığında burada ve proje listesinde “Gruba duyur” çıkar.</p>
      )}
    </>
  );
}
