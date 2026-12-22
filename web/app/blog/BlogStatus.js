'use client';
import { useState, useTransition } from 'react';
import { setBlogIdeaStatus } from '../actions';

const OPTIONS = ['Öneri', 'Yazılıyor', 'Yayınlandı', 'İptal'];
const COLORS = {
  'Öneri': { bg: '#fff', bd: '#e7e5e4', fg: '#57534e' },
  'Yazılıyor': { bg: '#eff6ff', bd: '#bfdbfe', fg: '#2563eb' },
  'Yayınlandı': { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#16a34a' },
  'İptal': { bg: '#f5f5f4', bd: '#e7e5e4', fg: '#a8a29e' },
};

export default function BlogStatus({ id, status }) {
  const norm = OPTIONS.includes(status) ? status : 'Öneri';
  const [val, setVal] = useState(norm);
  const [pending, start] = useTransition();
  const c = COLORS[val] || COLORS['Öneri'];

  function onChange(e) {
    const next = e.target.value;
    setVal(next);
    const fd = new FormData();
    fd.set('id', id);
    fd.set('status', next);
    start(() => setBlogIdeaStatus(fd));
  }

  return (
    <select value={val} onChange={onChange} disabled={pending}
      style={{ padding: '5px 8px', borderRadius: 7, border: `1px solid ${c.bd}`, background: c.bg, color: c.fg, fontSize: 12, fontWeight: 500, cursor: pending ? 'wait' : 'pointer', minWidth: 106, opacity: pending ? 0.6 : 1 }}>
      {OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
