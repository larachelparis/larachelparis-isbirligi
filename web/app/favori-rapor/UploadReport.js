'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UploadReport() {
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/favori-rapor-upload', { method: 'POST', body: fd });
      const d = await res.json();
      if (d.error) setMsg({ ok: false, text: d.error });
      else {
        setMsg({ ok: true, text: `${d.tip}: ${d.matched} kayıt işlendi (${d.total} satır).` });
        router.refresh();
      }
    } catch (err) {
      setMsg({ ok: false, text: String(err.message || err) });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <label style={{ padding: '8px 16px', borderRadius: 8, background: busy ? '#a8a29e' : '#2563eb', color: '#fff', fontSize: 13.5, fontWeight: 500, cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Yükleniyor…' : '📊 Excel yükle (Favori & Görüntülenme)'}
        <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} disabled={busy} style={{ display: 'none' }} />
      </label>
      {msg && <span style={{ fontSize: 13, color: msg.ok ? '#16a34a' : '#dc2626' }}>{msg.ok ? '✓ ' : '✗ '}{msg.text}</span>}
    </div>
  );
}
