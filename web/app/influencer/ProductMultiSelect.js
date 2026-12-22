'use client';
import { useState } from 'react';

export default function ProductMultiSelect({ name, products = [], defaultValue }) {
  const initial = (defaultValue || '').split(',').map((s) => s.trim()).filter(Boolean);
  const [selected, setSelected] = useState(initial);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const opts = [...new Set(products.map((p) => (p.title || '').split('/')[0].trim()).filter(Boolean))];
  const shown = q ? opts.filter((o) => o.toLowerCase().includes(q.toLowerCase())) : opts;
  const toggle = (o) => setSelected((s) => (s.includes(o) ? s.filter((x) => x !== o) : [...s, o]));

  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 150 }}>
      <input type="hidden" name={name} value={selected.join(', ')} />
      <button type="button" onClick={() => setOpen((o) => !o)}
        style={{ width: '100%', textAlign: 'left', padding: '5px 8px', borderRadius: 6, border: '1px solid #e7e5e4', background: '#fff', fontSize: 11.5, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ flex: 1, color: selected.length ? '#16a34a' : '#a8a29e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected.length ? `🎁 ${selected.length} ürün seçili` : '🎁 Gönderilen ürün seç'}
        </span>
        <span style={{ color: '#a8a29e', fontSize: 9 }}>▾</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 3, background: '#fff', border: '1px solid #e7e5e4', borderRadius: 8, boxShadow: '0 6px 20px rgba(0,0,0,.12)', zIndex: 50, padding: 6 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün ara…" autoFocus
            style={{ width: '100%', padding: '5px 7px', borderRadius: 6, border: '1px solid #e7e5e4', fontSize: 11.5, marginBottom: 4, boxSizing: 'border-box' }} />
          <div style={{ maxHeight: 180, overflowY: 'auto' }}>
            {shown.map((o) => (
              <label key={o} style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '4px 5px', cursor: 'pointer', borderRadius: 5, background: selected.includes(o) ? '#f0fdf4' : 'transparent' }}>
                <input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 11.5, lineHeight: 1.3 }}>{o}</span>
              </label>
            ))}
            {shown.length === 0 && <p style={{ fontSize: 11.5, color: '#a8a29e', padding: '4px 5px', margin: 0 }}>Eşleşen ürün yok.</p>}
          </div>
          <button type="button" onClick={() => setOpen(false)}
            style={{ width: '100%', marginTop: 4, padding: '5px', borderRadius: 6, border: 'none', background: '#16a34a', color: '#fff', fontSize: 11.5, cursor: 'pointer' }}>
            Tamam ({selected.length})
          </button>
        </div>
      )}
      {selected.length > 0 && (
        <p style={{ margin: '2px 0 0', fontSize: 10.5, color: '#15803d', lineHeight: 1.3 }}>
          {selected.join(', ').slice(0, 70)}{selected.join(', ').length > 70 ? '…' : ''}
        </p>
      )}
    </div>
  );
}
