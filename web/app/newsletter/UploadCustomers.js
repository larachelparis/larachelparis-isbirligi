'use client';
import { useState } from 'react';

export default function UploadCustomers() {
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  async function onFile(e) {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setLoading(true); setMsg('');
    try {
      const fd = new FormData(); fd.append('file', f);
      const r = await fetch('/api/newsletter-csv-upload', { method: 'POST', body: fd });
      const d = await r.json();
      if (d.error) setMsg('⚠ ' + d.error);
      else { setMsg(`✓ ${d.subscribers} abone · ${d.phone} telefonlu`); setTimeout(() => location.reload(), 1200); }
    } catch (e) { setMsg('Hata: ' + (e.message || e)); }
    setLoading(false);
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <label style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid #e7e5e4', background: loading ? '#a8a29e' : '#fff', color: loading ? '#fff' : '#2563eb', fontSize: 13, cursor: loading ? 'default' : 'pointer' }}>
        {loading ? 'Yükleniyor…' : '📤 Shopify müşteri CSV'}
        <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={loading} style={{ display: 'none' }} />
      </label>
      {msg && <span style={{ fontSize: 13, color: msg.startsWith('✓') ? '#16a34a' : '#dc2626' }}>{msg}</span>}
    </div>
  );
}
