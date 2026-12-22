import { createClient } from '../../../lib/supabase/server';
import { resendConfigured, RESEND_FROM, RESEND_REPLY_TO } from '../../../lib/resend';
import { fetchGroups } from '../groupData';
import { resolveGroup, INFLUENCER_COLS } from '../groupCriteria';
import { PORTAL_LAUNCH_TEMPLATE, PORTAL_LAUNCH_TEST_TEMPLATE } from '../portalLaunchEmail';
import LaunchPanel from './LaunchPanel';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // gönderim parçaları (10 e-posta, ~6 sn) bu sayfanın sunucu aksiyonlarıyla çalışır

async function all(query) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    out.push(...(data || []));
    if (error || !data || data.length < 1000) break;
  }
  return out;
}

export default async function PortalDuyurusu() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [influencers, logs, { groups, members }, { count: openCount }] = await Promise.all([
    all(() => supabase.from('influencers').select(`${INFLUENCER_COLS},email_opt_out,submitted_at`).order('id')),
    all(() => supabase.from('portal_email_log').select('id,to_email,template,status,error,created_at,sent_at')
      .in('template', [PORTAL_LAUNCH_TEMPLATE, PORTAL_LAUNCH_TEST_TEMPLATE]).order('id', { ascending: false })),
    fetchGroups(supabase),
    supabase.from('campaigns').select('id', { count: 'exact', head: true }).eq('status', 'open'),
  ]);

  const live = influencers.filter((i) => i.portal_status !== 'deleted');
  const groupList = groups.map((g) => ({
    id: g.id, name: g.name,
    ids: resolveGroup(live, g.criteria, members.filter((m) => m.group_id === g.id)).map((i) => i.id),
  }));
  const people = live.map((i) => ({
    id: i.id, full_name: i.full_name, email: i.email, email_opt_out: !!i.email_opt_out,
    worked: !!i.worked, portal_status: i.portal_status, submitted_at: i.submitted_at,
  }));

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 6 }}>Portal duyurusu</h1>
      <p className="sub" style={{ marginBottom: 14 }}>
        İş birliği portalının açıldığını influencer listesine e-postayla duyur. Hiçbir e-posta kendiliğinden gitmez: alıcıları ve metni görüp onayladığında gönderilir.
        Her adrese yalnız bir kez gider; gönderimi birkaç güne bölebilirsin.
      </p>
      <LaunchPanel
        people={people}
        groups={groupList}
        logs={logs}
        openCount={openCount || 0}
        keyConfigured={resendConfigured()}
        from={RESEND_FROM}
        replyTo={RESEND_REPLY_TO}
        defaultTestTo={user?.email || ''}
      />
    </>
  );
}
