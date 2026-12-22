'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// İş birliği bildirim zili: işlem bekleyen işlerin sayısı. Kalemler iş bitince kendiliğinden düşer
// (okundu durumu yok; ör. yeni başvuru incelendi işaretlenince listeden çıkar).
export default function PanelBell({ items = [] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const path = usePathname();
  const total = items.reduce((n, it) => n + (it.alert ? it.n : 0), 0);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="pbell" ref={ref}>
      <button type="button" className="pbell-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true"
        aria-label={total ? `${total} işlem bekleyen bildirim` : 'Bildirimler'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        <span>Bildirimler</span>
        {total > 0 && <span className="pbell-n">{total > 99 ? '99+' : total}</span>}
      </button>
      {open && (
        <div className="pbell-pop" role="menu">
          {items.filter((it) => it.n > 0).length === 0 && <p className="pbell-empty">Bekleyen iş yok.</p>}
          {items.filter((it) => it.n > 0).map((it) => (
            <Link key={it.key} href={it.href} role="menuitem" className={it.alert ? 'pbell-item alert' : 'pbell-item'}>
              <b>{it.n}</b>
              <span>{it.label}<small>{it.hint}</small></span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
