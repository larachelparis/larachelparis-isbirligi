import Shell from '../components/Shell';
import Dashboard from '../components/Dashboard';
import { requireMember } from '../lib/portal';
import { myLevel } from '../lib/levels';

export const dynamic = 'force-dynamic';

export default async function AnaSayfa() {
  const { supabase, me } = await requireMember();
  // RLS yalnız yayındaki projeleri döndürür.
  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id,title,summary,cover_image,collab_type,fee_amount,product_value,platforms,content_types,apply_deadline,quota')
    .order('published_at', { ascending: false });
  const { data: apps } = await supabase.rpc('portal_my_applications');
  const { data: lv } = await supabase.rpc('portal_my_level_inputs');

  return (
    <Shell me={me} wide title="Ana sayfa">
      <Dashboard me={me} campaigns={campaigns || []} apps={apps || []} level={myLevel(lv || {})} />
    </Shell>
  );
}
