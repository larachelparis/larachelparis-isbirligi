'use client';
import { useState } from 'react';
import { updateRecurringTask, deleteRecurringTask } from '../actions';
import MultiPicker from '../MultiPicker';
import SaveButton from '../SaveButton';

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYGUN = Array.from({ length: 31 }, (_, i) => i + 1);
const inS = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5 };
const th = { textAlign: 'left', fontSize: 11, fontWeight: 600, color: '#a8a29e', textTransform: 'uppercase', letterSpacing: 0.3, padding: '6px 6px' };
const td = { padding: '8px 6px', borderTop: '1px solid #f5f5f4', fontSize: 13, verticalAlign: 'middle' };

export default function RecurringList({ items = [], members = [], period }) {
  const [editId, setEditId] = useState(null);
  const memName = (ids) => (ids || []).map((id) => (members.find((m) => m.id === id) || {}).name).filter(Boolean).join(', ');
  const dayLabel = (r) => (period === 'monthly' ? `Her ayın ${r.monthday}.` : GUN[r.weekday] ?? '—');

  if (!items.length) return <p className="sub" style={{ margin: '10px 0 0', color: '#a8a29e' }}>Henüz görev yok.</p>;

  return (
    <>
      <p className="sub" style={{ margin: '12px 0 4px', fontWeight: 600, color: '#78716c' }}>Kayıtlı görevler ({items.length})</p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: period === 'monthly' ? 120 : 100 }}>{period === 'monthly' ? 'Ay günü' : 'Gün'}</th>
              <th style={th}>Görev</th>
              <th style={th}>Sorumlu</th>
              <th style={{ ...th, width: 120 }} />
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (editId === r.id ? (
              <tr key={r.id}>
                <td colSpan={4} style={{ ...td, background: '#f8fbff' }}>
                  <form action={updateRecurringTask} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="period" value={period} />
                    {period === 'monthly'
                      ? <select name="monthday" defaultValue={r.monthday ?? 1} style={inS}>{AYGUN.map((d) => <option key={d} value={d}>Her ayın {d}.</option>)}</select>
                      : <select name="weekday" defaultValue={r.weekday ?? 0} style={inS}>{GUN.map((g, i) => <option key={i} value={i}>{g}</option>)}</select>}
                    <input name="title" defaultValue={r.title} style={{ ...inS, flex: '1 1 180px' }} />
                    <MultiPicker members={members} defaultSelected={r.assignee_ids || []} name="assignee_ids" />
                    <SaveButton style={{ padding: '6px 13px', borderRadius: 7, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12.5, fontWeight: 500, cursor: 'pointer' }} />
                    <button type="button" onClick={() => setEditId(null)} style={{ padding: '6px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#78716c', fontSize: 12.5, cursor: 'pointer' }}>İptal</button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={r.id}>
                <td style={{ ...td, fontWeight: 600, color: '#0891b2', whiteSpace: 'nowrap' }}>{dayLabel(r)}</td>
                <td style={td}>{r.title}</td>
                <td style={{ ...td, color: memName(r.assignee_ids) ? '#2563eb' : '#a8a29e' }}>{memName(r.assignee_ids) || 'herkes'}</td>
                <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button onClick={() => setEditId(r.id)} style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#2563eb', fontSize: 12, cursor: 'pointer', marginRight: 6 }}>Düzenle</button>
                  <form action={deleteRecurringTask} onSubmit={(e) => { if (!confirm(`"${r.title}" silinsin mi?`)) e.preventDefault(); }} style={{ display: 'inline' }}>
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" title="Sil" style={{ border: 'none', background: 'none', color: '#dc2626', fontSize: 13, cursor: 'pointer' }}>🗑</button>
                  </form>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    </>
  );
}
