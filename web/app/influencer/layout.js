import { Suspense } from 'react';
import { createClient } from '../../lib/supabase/server';
import SectionNav from './SectionNav';
import { STAGES, GROUPS } from './stages';
import PanelBell from './PanelBell';
import { contentDue } from './deadline';

// İş birliği bölümünün çerçevesi: solda bölüm menüsü (sayaçlı), sağda sayfa.
export default async function InfluencerLayout({ children }) {
  const supabase = createClient();
  const [{ data: apps }, { count: pending }, { data: unread }, { count: open }, { count: deletion }] = await Promise.all([
    supabase.from('campaign_applications').select('status,reviewed_at,delivered_at,campaigns(delivery_days)'),
    supabase.from('influencers').select('id', { count: 'exact', head: true }).eq('portal_status', 'pending'),
    supabase.from('application_messages').select('application_id').eq('sender', 'influencer').is('read_at', null),
    supabase.from('campaigns').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('influencer_deletion_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  const by = {};
  for (const a of apps || []) by[a.status] = (by[a.status] || 0) + 1;
  const sum = (sts) => sts.reduce((n, s) => n + (by[s] || 0), 0);
  const counts = {
    open: open || 0,
    pending: pending || 0,
    deletion: deletion || 0,
    unread: new Set((unread || []).map((m) => m.application_id)).size,
    basvuru: by.applied || 0, // yedekler bekleyen sayılmaz
    kargo: sum(STAGES.find((s) => s.key === 'kargo').statuses),
    devam: sum(GROUPS.devam),
  };

  // Teklif yanıtları (son 7 gün). Kolon 0054 ile gelir; yoksa sorgu boş döner, zil yine çalışır.
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data: replies } = await supabase.from('campaign_applications').select('status').gte('responded_at', weekAgo);
  const list = apps || [];
  const bell = [
    { key: 'yeni', n: list.filter((a) => a.status === 'applied' && !a.reviewed_at).length, alert: true,
      label: 'Yeni başvuru', hint: 'henüz incelenmedi', href: '/influencer/basvurular?asama=basvuru&isaret=incelenmedi' },
    { key: 'mesaj', n: counts.unread, alert: true, label: 'Okunmamış mesaj', hint: 'başvuru yazışmalarında', href: '/influencer/basvurular?mesaj=1' },
    { key: 'icerik', n: by.content_submitted || 0, alert: true, label: 'İçerik onay bekliyor', hint: 'gelen içeriği incele', href: '/influencer/basvurular?durum=content_submitted' },
    { key: 'gecikme', n: list.filter((a) => contentDue(a)?.overdue).length, alert: true, label: 'İçerik teslimi gecikti', hint: 'teslim süresi doldu', href: '/influencer/basvurular?gecikme=1' },
    { key: 'kayit', n: counts.pending, alert: true, label: 'Kayıt onayı bekliyor', hint: 'portala yeni kaydolanlar', href: '/influencer/basvurular?sekme=influencer' },
    { key: 'silme', n: counts.deletion, alert: true, label: 'Hesap silme talebi', hint: 'portaldan, onay bekliyor', href: '/influencer/silme-talepleri' },
    { key: 'teklif', n: (replies || []).length, alert: false, label: 'Teklif yanıtı', hint: `son 7 gün · ${(replies || []).filter((r) => r.status !== 'cancelled').length} kabul`, href: '/influencer/basvurular' },
  ];

  return (
    <div className="inf-shell">
      <Suspense fallback={<nav className="inf-nav" aria-hidden="true" />}>
        <SectionNav counts={counts} />
      </Suspense>
      <div className="inf-body">
        <div className="inf-topline"><PanelBell items={bell} /></div>
        {children}
      </div>
    </div>
  );
}
