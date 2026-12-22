'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function FixButton({ id, item }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const router = useRouter();

  async function run() {
    if (!window.confirm(`"${item}" için otomatik düzeltme çalıştırılsın mı?\n\nSorunlu ürünlerin SEO başlık/açıklamaları AI ile benzersizleştirilip Shopify'a yazılır (seferde en fazla 15 ürün). Bu işlem mağazadaki ürün SEO alanlarını DEĞİŞTİRİR.`)) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/checklist-fix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const d = await r.json();
      setMsg(d.error ? `❌ ${d.error}` : `✅ ${d.message}`);
      if (!d.error) router.refresh();
    } catch (e) { setMsg('❌ ' + String(e).slice(0, 120)); }
    setBusy(false);
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <button onClick={run} disabled={busy}
        style={{ padding: '4px 12px', borderRadius: 7, border: 'none', background: busy ? '#93c5fd' : '#2563eb', color: '#fff', fontSize: 12, fontWeight: 600, cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Düzeltiliyor…' : '🔧 Onayla ve düzelt'}
      </button>
      {msg && <span style={{ fontSize: 12, color: msg.startsWith('✅') ? '#16a34a' : '#dc2626' }}>{msg}</span>}
    </span>
  );
}
