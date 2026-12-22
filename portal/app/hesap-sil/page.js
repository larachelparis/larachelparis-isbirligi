import Shell from '../../components/Shell';
import DeletionView from '../../components/DeletionView';
import { requireMember } from '../../lib/portal';

export const dynamic = 'force-dynamic';

const ACTIVE = ['approved', 'shipped', 'delivered', 'content_submitted', 'revision', 'content_approved'];

export default async function HesapSil() {
  const { supabase, me, status } = await requireMember({ allowPending: true });
  const [{ data: req }, { data: apps }] = await Promise.all([
    supabase.rpc('portal_my_deletion'),
    supabase.rpc('portal_my_applications'),
  ]);
  const active = (apps || []).filter((a) => ACTIVE.includes(a.status)).length;
  return (
    <Shell me={me} nav={status === 'active'} title="Hesabımı sil">
      <DeletionView req={req || null} active={active} />
    </Shell>
  );
}
