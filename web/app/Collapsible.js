'use client';
import { useState, useEffect } from 'react';

export default function Collapsible({ id, icon, title, summary, badge, badgeBg = '#f5f5f4', badgeFg = '#57534e', accent, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  // Üst kartlardan #id çapasıyla gelinince bölüm kapalıysa kendini açar
  useEffect(() => {
    if (!id) return;
    const check = () => { if (window.location.hash === '#' + id) setOpen(true); };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, [id]);
  return (
    <div id={id} className="card" style={{ padding: 0, overflow: 'hidden', borderLeft: accent ? `3px solid ${accent}` : undefined, scrollMarginTop: 16 }}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
        {icon && <span style={{ fontSize: 15, flexShrink: 0 }}>{icon}</span>}
        <span style={{ fontWeight: 600, fontSize: 14, color: '#1c1917', flexShrink: 0 }}>{title}</span>
        {summary && <span style={{ fontSize: 12.5, color: '#a8a29e', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summary}</span>}
        {!summary && <span style={{ flex: 1 }} />}
        {badge != null && <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 10px', borderRadius: 20, background: badgeBg, color: badgeFg, whiteSpace: 'nowrap', flexShrink: 0 }}>{badge}</span>}
        <span style={{ fontSize: 10, color: '#a8a29e', flexShrink: 0, transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>▶</span>
      </button>
      {open && <div style={{ padding: '12px 16px 16px', borderTop: '1px solid #f5f5f4' }}>{children}</div>}
    </div>
  );
}
