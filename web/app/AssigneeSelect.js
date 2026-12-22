'use client';
import { useState, useTransition } from 'react';
import { setActionAssignee } from './actions';

export default function AssigneeSelect({ id, assigneeId, members = [] }) {
  const [val, setVal] = useState(assigneeId ? String(assigneeId) : '');
  const [pending, start] = useTransition();
  const assigned = val !== '';

  function onChange(e) {
    const next = e.target.value;
    setVal(next);
    const fd = new FormData();
    fd.set('id', id);
    fd.set('assignee_id', next);
    start(() => setActionAssignee(fd));
  }

  return (
    <select value={val} onChange={onChange} disabled={pending} title="Sorumlu"
      style={{ padding: '5px 8px', borderRadius: 7, border: `1px solid ${assigned ? '#bfdbfe' : '#e7e5e4'}`, background: assigned ? '#eff6ff' : '#fff', color: assigned ? '#2563eb' : '#a8a29e', fontSize: 12, fontWeight: 500, cursor: pending ? 'wait' : 'pointer', minWidth: 108, opacity: pending ? 0.6 : 1 }}>
      <option value="">👤 Atanmadı</option>
      {members.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
    </select>
  );
}
