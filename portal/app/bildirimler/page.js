import Link from 'next/link';
import Shell from '../../components/Shell';
import Icon from '../../components/Icon';
import MarkRead from './MarkRead';
import { requireMember, NOTIFY_TEXT } from '../../lib/portal';

export const dynamic = 'force-dynamic';

const ICON = { offer: 'heart', message: 'chat', approved: 'checkCircle', shipped: 'truck', delivered: 'clock', revision: 'eye',
  content_approved: 'megaphone', published: 'check', completed: 'check', waitlist: 'hourglass', rejected: 'close' };

function when(d) {
  const t = new Date(d);
  const mins = Math.round((Date.now() - t.getTime()) / 60000);
  if (mins < 1) return 'şimdi';
  if (mins < 60) return `${mins} dk önce`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} sa önce`;
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' }).format(t);
}

function hrefOf(n) {
  if (n.kind === 'message') return `/basvurularim?mesaj=${n.application_id}`;
  if (n.kind === 'offer') return '/basvurularim?durum=sende';
  if (n.status === 'content_approved' || n.status === 'delivered') return '/basvurularim?durum=sende';
  return '/basvurularim';
}

export default async function Bildirimler() {
  const { supabase, me } = await requireMember();
  const { data } = await supabase.rpc('portal_notifications', { p_limit: 50 });
  const list = Array.isArray(data) ? data : [];
  const unread = list.filter((n) => !n.read_at).length;

  return (
    <Shell me={me} title="Bildirimler">
      <MarkRead any={unread > 0} />
      <h1>Bildirimler</h1>
      <p className="lead">Tekliflerin, başvurularındaki gelişmeler ve ekipten gelen mesajlar.</p>
      {!list.length && <div className="empty">Henüz bildirim yok. <Link href="/projeler">Açık projelere göz at.</Link></div>}
      <ul className="notice-list">
        {list.map((n) => {
          const key = n.kind === 'status' ? n.status : n.kind;
          return (
            <li key={n.id} className={n.read_at ? undefined : 'new'}>
              <Link href={hrefOf(n)}>
                <span className="notice-ico" aria-hidden="true"><Icon name={ICON[key] || 'inbox'} size={18} /></span>
                <span className="notice-text">
                  <b>{NOTIFY_TEXT[key] || 'Başvurunda gelişme var'}</b>
                  <span>{n.title}</span>
                </span>
                <span className="notice-time">{when(n.created_at)}</span>
                {!n.read_at && <span className="sr-only">yeni</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
