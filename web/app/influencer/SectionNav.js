'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import NavIcon from '../NavIcon';
import { PORTAL_URL } from './announceEmail';
import { BRAND } from '../../lib/brand';

// İş birliği bölümünün kendi menüsü (Kolaj marka panelindeki "UGC" grubunun karşılığı).
// Geniş ekranda içerik solunda dikey sütun, dar ekranda yatay kaydırılan şerit.
export default function SectionNav({ counts = {} }) {
  const path = usePathname();
  const sp = useSearchParams();
  const asama = sp?.get('asama') || '';
  const sekme = sp?.get('sekme') || '';
  const onBasvurular = path === '/influencer/basvurular';

  const items = [
    { href: '/influencer', label: 'Panel', icon: 'home', on: path === '/influencer' },
    { href: '/influencer/projeler', label: 'Projeler', icon: 'grid', on: path.startsWith('/influencer/projeler'), n: counts.open, tone: 'soft' },
    { group: 'Başvurular' },
    { href: '/influencer/basvurular', label: 'Tüm başvurular', icon: 'inbox', on: onBasvurular && !asama && !sekme, n: counts.unread, tone: 'alert', title: 'okunmamış mesaj' },
    { href: '/influencer/basvurular?asama=basvuru', label: 'Seçim bekleyen', icon: 'clock', on: onBasvurular && asama === 'basvuru', n: counts.basvuru, tone: 'alert' },
    { href: '/influencer/basvurular?asama=kargo', label: 'Kargolar', icon: 'truck', on: onBasvurular && asama === 'kargo', n: counts.kargo },
    { href: '/influencer/basvurular?asama=devam', label: 'Devam eden', icon: 'camera', on: onBasvurular && ['devam', 'cekim', 'inceleme', 'yayin'].includes(asama), n: counts.devam },
    { href: '/influencer/basvurular?asama=tamam', label: 'Tamamlanan', icon: 'checkCircle', on: onBasvurular && asama === 'tamam' },
    { group: 'İçerik üreticileri' },
    { href: '/influencer/basvurular?sekme=influencer', label: 'Kayıt onayı', icon: 'userCheck', on: onBasvurular && sekme === 'influencer', n: counts.pending, tone: 'alert' },
    { href: '/influencer/kisiler', label: 'Kişiler', icon: 'users', on: path.startsWith('/influencer/kisiler') },
    { href: '/influencer/gruplar', label: 'Gruplar', icon: 'layers', on: path.startsWith('/influencer/gruplar') },
    { href: '/influencer/seviyeler', label: 'Seviyeler', icon: 'checkCircle', on: path.startsWith('/influencer/seviyeler') },
    { href: '/influencer/silme-talepleri', label: 'Silme talepleri', icon: 'userCheck', on: path.startsWith('/influencer/silme-talepleri'), n: counts.deletion, tone: 'alert' },
  ];

  return (
    <nav className="inf-nav" aria-label="İş birliği menüsü">
      <Link href="/influencer/projeler/yeni" className="inf-nav-cta"><NavIcon name="plus" /> Yeni proje</Link>
      {items.map((it) => (it.group ? (
        <p key={it.group} className="inf-nav-grp">{it.group}</p>
      ) : (
        <Link key={it.href} href={it.href} className={it.on ? 'inf-nav-link on' : 'inf-nav-link'} aria-current={it.on ? 'page' : undefined}>
          <NavIcon name={it.icon} />
          <span>{it.label}</span>
          {it.n > 0 && (
            <span className={`inf-nav-n ${it.tone || ''}`} aria-label={it.title ? `${it.n} ${it.title}` : undefined}>{it.n}</span>
          )}
        </Link>
      )))}
      <p className="inf-nav-grp">Portal</p>
      <Link href="/influencer/portal-duyurusu" className={path.startsWith('/influencer/portal-duyurusu') ? 'inf-nav-link on' : 'inf-nav-link'} aria-current={path.startsWith('/influencer/portal-duyurusu') ? 'page' : undefined}>
        <NavIcon name="megaphone" />
        <span>Portal duyurusu</span>
      </Link>
      <a href={PORTAL_URL} target="_blank" rel="noreferrer" className="inf-nav-link" title={`${BRAND.portalHost} yeni sekmede açılır`}>
        <NavIcon name="link" />
        <span>Portalı aç ↗</span>
      </a>
    </nav>
  );
}
