'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import { BRAND } from '../lib/brand';

// Girişli üyenin uygulama kabuğu: sol kenar menü (dar ekranda çekmece) + üst çubuk.
const MAIN = [
  { href: '/', label: 'Ana sayfa', icon: 'home' },
  { href: '/projeler', label: 'Projeler', icon: 'grid' },
  { href: '/basvurularim', label: 'Başvurularım', icon: 'inbox', badge: true },
];
const ACCOUNT = [
  { href: '/profil', label: 'Profilim', icon: 'user' },
  { href: '/seviye', label: 'Seviyem', icon: 'award' },
];

function isActive(path, href) {
  if (href === '/') return path === '/';
  if (href === '/projeler') return path.startsWith('/projeler') || path.startsWith('/proje/');
  return path.startsWith(href);
}

function initials(name, email) {
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  const two = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : src.slice(0, 2);
  return two.toLocaleUpperCase('tr-TR');
}

export default function AppFrame({ me, unread = 0, notices = 0, admin = false, title, children }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  // Sayfa değişince çekmece kapanır; Esc de kapatır.
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const item = ({ href, label, icon, badge }) => (
    <Link key={href} href={href} className="side-link" aria-current={isActive(path, href) ? 'page' : undefined}>
      <Icon name={icon} />
      <span>{label}</span>
      {badge && unread > 0 && <span className="badge" aria-label={`${unread} okunmamış mesaj`}>{unread}</span>}
    </Link>
  );

  return (
    <div className="app" data-menu={open ? 'open' : undefined}>
      <aside className="side" id="yan-menu" aria-label="Ana menü">
        <div className="side-head">
          <Link href="/" className="brand" aria-label={`${BRAND.name} iş birliği, ana sayfa`}>
            <img src={BRAND.logo} alt={BRAND.name} width={BRAND.logoW} height={BRAND.logoH} />
          </Link>
          <button type="button" className="icon-btn side-close" onClick={() => setOpen(false)} aria-label="Menüyü kapat">
            <Icon name="close" />
          </button>
        </div>
        <span className="motto side-motto">iş birliği</span>

        <Link href="/projeler" className="btn side-cta">
          <Icon name="search" size={16} /> Projelere göz at
        </Link>

        <nav className="side-nav">
          {MAIN.map(item)}
          <p className="side-label">Hesap</p>
          {ACCOUNT.map(item)}
          <a className="side-link" href={`mailto:${BRAND.email}`}>
            <Icon name="help" />
            <span>Destek</span>
          </a>
          {admin && (
            <>
              <p className="side-label">Yönetim</p>
              <a className="side-link" href="https://saticipanel.com/influencer" target="_blank" rel="noreferrer">
                <Icon name="grid" />
                <span>Yönetim paneli ↗</span>
              </a>
            </>
          )}
        </nav>

        <div className="side-foot">
          <div className="me">
            <span className="avatar" aria-hidden="true">{initials(me?.full_name, me?.email)}</span>
            <span className="me-text">
              <b>{me?.full_name || 'Hesabım'}</b>
              <span>{me?.email}</span>
            </span>
          </div>
          <form action="/cikis" method="post">
            <button className="icon-btn" title="Çıkış" aria-label="Çıkış">
              <Icon name="logout" />
            </button>
          </form>
        </div>
      </aside>
      <button type="button" className="scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />

      <div className="main-col">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setOpen(true)}
            aria-label="Menüyü aç" aria-expanded={open} aria-controls="yan-menu">
            <Icon name="menu" />
          </button>
          <span className="topbar-title">{title}</span>
          <Link href="/basvurularim" className="icon-btn bell" aria-label={unread ? `${unread} okunmamış mesaj` : 'Mesajlar'}>
            <Icon name="chat" />
            {unread > 0 && <span className="dot">{unread}</span>}
          </Link>
          <Link href="/bildirimler" className="icon-btn bell" aria-current={path === '/bildirimler' ? 'page' : undefined}
            aria-label={notices ? `${notices} yeni bildirim` : 'Bildirimler'}>
            <Icon name="bell" />
            {notices > 0 && <span className="dot">{notices > 9 ? '9+' : notices}</span>}
          </Link>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
