import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/server';
import { resendConfigured, RESEND_FROM, RESEND_REPLY_TO } from '../../../../../lib/resend';
import AnnouncePanel from './AnnouncePanel';
import { fetchInfluencers, fetchGroups, MIGRATION_NOTE } from '../../../groupData';
import { resolveGroup, describeCriteria } from '../../../groupCriteria';
import { ANNOUNCE_TEMPLATE, ANNOUNCE_TEST_TEMPLATE } from '../../../announceEmail';
import { CAMPAIGN_STATUS, STATUS_COLOR } from '../../../portalLabels';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // gönderim parçaları (10 e-posta, ~6 sn) bu sayfanın sunucu aksiyonlarıyla çalışır

export default async function Duyur({ params, searchParams }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: campaign } = await supabase.from('campaigns').select('*').eq('id', Number(params.id) || 0).maybeSingle();
  if (!campaign) notFound();

  const [{ groups, members, missing }, influencers] = await Promise.all([fetchGroups(supabase), fetchInfluencers(supabase)]);

  const logs = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from('portal_email_log')
      .select('id,to_email,template,status,error,group_id,created_at,sent_at')
      .eq('campaign_id', campaign.id).in('template', [ANNOUNCE_TEMPLATE, ANNOUNCE_TEST_TEMPLATE])
      .order('id', { ascending: false }).range(from, from + 999);
    logs.push(...(data || []));
    if (!data || data.length < 1000) break;
  }

  // Tarayıcıya yalnız gruplarda geçen kişiler ve gereken alanlar gider.
  const used = new Set();
  const groupList = groups.map((g) => {
    const ids = resolveGroup(influencers, g.criteria, members.filter((m) => m.group_id === g.id)).map((i) => i.id);
    ids.forEach((id) => used.add(id));
    return { id: g.id, name: g.name, summary: describeCriteria(g.criteria), ids };
  });
  const people = influencers.filter((i) => used.has(i.id))
    .map((i) => ({ id: i.id, full_name: i.full_name, email: i.email, email_opt_out: !!i.email_opt_out, worked: !!i.worked, portal_status: i.portal_status }));

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <h1 className="h1" style={{ margin: 0 }}>Projeyi gruba duyur</h1>
        <Link href="/influencer/projeler" style={{ fontSize: 13, color: '#57534e' }}>← Projelere dön</Link>
      </div>
      <p className="sub" style={{ marginBottom: 14 }}>
        <b style={{ color: '#1c1917' }}>{campaign.title}</b>{' '}
        <span style={{ fontWeight: 700, color: STATUS_COLOR[campaign.status] }}>● {CAMPAIGN_STATUS[campaign.status]}</span>
        {' '}· Hiçbir e-posta kendiliğinden gitmez; aşağıda alıcıları ve metni görüp onayladığında gönderilir. Aynı proje aynı adrese ikinci kez gitmez.
      </p>

      {missing
        ? <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}><p style={{ margin: 0, fontSize: 13.5 }}>{MIGRATION_NOTE}</p></div>
        : (
          <AnnouncePanel
            campaign={campaign}
            groups={groupList}
            people={people}
            logs={logs}
            keyConfigured={resendConfigured()}
            from={RESEND_FROM}
            replyTo={RESEND_REPLY_TO}
            defaultTestTo={user?.email || ''}
            preselect={Number(searchParams?.grup) || null}
          />
        )}
    </>
  );
}
