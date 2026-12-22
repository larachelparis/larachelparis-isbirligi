import Shell from '../../components/Shell';
import LevelView from '../../components/LevelView';
import { requireMember } from '../../lib/portal';
import { myLevel } from '../../lib/levels';

export const dynamic = 'force-dynamic';

// Influencer'ın kendi seviyesi + seviyelerin ve skorun açıklaması.
export default async function Seviye() {
  const { supabase, me } = await requireMember();
  const { data } = await supabase.rpc('portal_my_level_inputs');
  return (
    <Shell me={me} title="Seviyem">
      <LevelView s={myLevel(data || {})} />
    </Shell>
  );
}