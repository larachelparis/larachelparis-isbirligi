'use client';
import { useState, useTransition } from 'react';
import { setActionAssignees } from './actions';

export default function AssigneeMulti({ id, selected = [], members = [] }) {
  const [sel, setSel] = useState((selected || []).map(String));
  const [pending, start] = useTransition();

  function toggle(mid) {
    const s = new Set(sel);
    s.has(mid) ? s.delete(mid) : s.add(mid);
    const arr = [...s];
    setSel(arr);
    const fd = new FormData();
    fd.set('id', id);
    fd.set('assignee_ids', arr.join(','));
    start(() => setActionAssignees(fd));
  }

  if (members.length === 0) return <span style={{ fontSize: 11, color: '#a8a29e' }}>ekip yok</span>;
  return (
    <div className="assignee-chips" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', opacity: pending ? 0.6 : 1, maxWidth: 220 }}>
      {members.map((m) => {
        const on = sel.includes(String(m.id));
        const fn = (m.name || '').split(' ')[0];
        return (
          <button key={m.id} onClick={() => toggle(String(m.id))} disabled={pending} title={m.name}
            style={{ padding: '3px 9px', borderRadius: 12, border: `1px solid ${on ? '#2563eb' : '#e7e5e4'}`, background: on ? '#2563eb' : '#fff', color: on ? '#fff' : '#78716c', fontSize: 11.5, fontWeight: on ? 600 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {fn}
          </button>
        );
      })}
    </div>
  );
}
