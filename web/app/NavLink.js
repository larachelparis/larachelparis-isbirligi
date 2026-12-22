'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export default function NavLink({ href, className = '', children }) {
  const pathname = usePathname();
  const ref = useRef(null);
  const active = href === '/' ? pathname === '/' : (pathname === href || pathname.startsWith(href + '/'));
  // Aktif öğe zaten görünürse kıpırdamaz ('nearest'); tam sayfa yenilemede menü en üstte
  // kaldıysa aktif öğeyi görünür alana getirir. Soft geçişte konum zaten korunur (sticky sidebar).
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    <Link ref={ref} href={href} className={`${className}${active ? ' active' : ''}`}>{children}</Link>
  );
}
