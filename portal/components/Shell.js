import Link from 'next/link';
import AppFrame from './AppFrame';
import { createClient } from '../lib/supabase/server';
import { BRAND } from '../lib/brand';

// Giriş yapmış üyenin sayfa çerçevesi.
// nav: onaylı üye → kenar menülü uygulama kabuğu; kayıt/bekleme ekranları → sade üst çubuk.
// wide: proje listesi gibi geniş sayfalar. title: üst çubuktaki sayfa adı.
export default async function Shell({ me, nav = true, wide = false, title = '', children }) {
  if (!nav) {
    return (
      <>
        <header className="top">
          <Link href="/" className="brand" aria-label={`${BRAND.name} iş birliği, ana sayfa`}>
            <img src={BRAND.logo} alt={BRAND.name} width={BRAND.logoW} height={BRAND.logoH} />
            <span className="motto">iş birliği</span>
          </Link>
          <form action="/cikis" method="post">
            <button className="link" title={me?.email || ''}>Çıkış</button>
          </form>
        </header>
        <main className="wrap">{children}</main>
      </>
    );
  }

  // Menüdeki "Başvurularım" rozeti: panelden gelen okunmamış mesajlar.
  let unread = 0;
  let notices = 0;
  let admin = false;
  if (me) {
    const supabase = createClient();
    const [{ data: u }, { data: n }, { data: owner }] = await Promise.all([
      supabase.rpc('portal_unread_count'),
      supabase.rpc('portal_notification_count'),
      supabase.rpc('is_panel_owner'), // yönetim paneli linki yalnız panel sahibine
    ]);
    unread = Number(u) || 0;
    notices = Number(n) || 0;
    admin = owner === true;
  }
  return (
    <AppFrame me={me} unread={unread} notices={notices} admin={admin} title={title}>
      <div className={wide ? 'page wide' : 'page'}>{children}</div>
    </AppFrame>
  );
}
