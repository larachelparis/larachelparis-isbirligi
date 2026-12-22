import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import GroupEditor from '../GroupEditor';
import { fetchInfluencers, MIGRATION_NOTE } from '../../groupData';

export const dynamic = 'force-dynamic';

export default async function GrupForm({ params }) {
  const supabase = createClient();
  const isNew = params.id === 'yeni';
  let group = null;
  let members = [];
  if (!isNew) {
    const { data } = await supabase.from('influencer_groups').select('*').eq('id', Number(params.id) || 0).maybeSingle();
    if (!data) notFound();
    group = data;
    const { data: m } = await supabase.from('influencer_group_members').select('influencer_id,mode').eq('group_id', group.id).limit(5000);
    members = m || [];
  }
  const { error: tableError } = await supabase.from('influencer_groups').select('id').limit(1);
  const influencers = await fetchInfluencers(supabase);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <h1 className="h1" style={{ margin: 0 }}>{isNew ? 'Yeni grup' : group.name}</h1>
        <Link href="/influencer/gruplar" style={{ fontSize: 13, color: '#57534e' }}>← Gruplara dön</Link>
      </div>
      {tableError
        ? <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}><p style={{ margin: 0, fontSize: 13.5 }}>{MIGRATION_NOTE}</p></div>
        : <GroupEditor group={group} members={members} influencers={influencers} />}
    </>
  );
}
