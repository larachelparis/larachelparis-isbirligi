import { createClient } from '../../lib/supabase/server';
import PanelView from './PanelView';

export const dynamic = 'force-dynamic';

// İş birliği ana paneli: veriyi çeker, PanelView çizer.
export default async function InfluencerPanel() {
  const supabase = createClient();
  const [{ data: campaigns }, { data: apps }, { count: pending }, { data: unreadMsgs }, { count: people }] = await Promise.all([
    supabase.from('campaigns').select('id,title,status,quota,apply_deadline,collab_type,cover_image').order('created_at', { ascending: false }),
    supabase.from('campaign_applications').select('id,campaign_id,status,payment_status'),
    supabase.from('influencers').select('id', { count: 'exact', head: true }).eq('portal_status', 'pending'),
    supabase.from('application_messages').select('application_id').eq('sender', 'influencer').is('read_at', null),
    supabase.from('influencers').select('id', { count: 'exact', head: true }),
  ]);

  return <PanelView campaigns={campaigns} apps={apps} pending={pending} unreadMsgs={unreadMsgs} people={people} />;
}
