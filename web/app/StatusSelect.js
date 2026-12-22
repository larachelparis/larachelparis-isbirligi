'use client';
import { useState, useTransition } from 'react';
import { setActionItemStatus } from './actions';

const OPTIONS = ['Yapılacak', 'Devam ediyor', 'Tamamlandı', 'İptal', 'Silindi'];
const COLORS = {
  'Yapılacak': { bg: '#fff', bd: '#e7e5e4', fg: '#57534e' },
  'Devam ediyor': { bg: '#eff6ff', bd: '#bfdbfe', fg: '#2563eb' },
  'Tamamlandı': { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#16a34a' },
  'İptal': { bg: '#f5f5f4', bd: '#e7e5e4', fg: '#a8a29e' },
  'Silindi': { bg: '#fef2f2', bd: '#fecaca', fg: '#b91c1c' },
};

export default function StatusSelect({ id, status }) {
  const [val, setVal] = useState(status || 'Yapılacak');
  const [pending, start] = useTransition();
  const c = COLORS[val] || COLORS['Yapılacak'];

  function onChange(e) {
    const next = e.target.value;
    setVal(next);
    const fd = new FormData();
    fd.set('id', id);
    fd.set('status', next);
    start(() => setActionItemStatus(fd));
  }

  return (
    <select value={val} onChange={onChange} disabled={pending}
      style={{ padding: '5px 8px', borderRadius: 7, border: `1px solid ${c.bd}`, background: c.bg, color: c.fg, fontSize: 12, fontWeight: 500, cursor: pending ? 'wait' : 'pointer', minWidth: 116, opacity: pending ? 0.6 : 1 }}>
      {OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
