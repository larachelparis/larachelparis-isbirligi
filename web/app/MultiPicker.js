'use client';
import { useState } from 'react';

export default function MultiPicker({ members = [], defaultSelected = [], name = 'assignee_ids' }) {
  const [sel, setSel] = useState((defaultSelected || []).map(String));
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  if (members.length === 0) return <input type="hidden" name={name} value="" />;
  return (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
      <input type="hidden" name={name} value={sel.join(',')} />
      {members.map((m) => {
        const on = sel.includes(String(m.id));
        const fn = (m.name || '').split(' ')[0];
        return (
          <button type="button" key={m.id} onClick={() => toggle(String(m.id))} title={m.name}
            style={{ padding: '3px 9px', borderRadius: 12, border: `1px solid ${on ? '#2563eb' : '#e7e5e4'}`, background: on ? '#eff6ff' : '#fff', color: on ? '#1d4ed8' : '#a8a29e', fontSize: 11.5, fontWeight: on ? 600 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {fn}
          </button>
        );
      })}
    </span>
  );
}
