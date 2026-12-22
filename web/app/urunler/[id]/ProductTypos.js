'use client';
import { useState } from 'react';

export default function ProductTypos({ barcode, typos, correctedTitle, correctedDesc }) {
  const [state, setState] = useState('idle');
  const [err, setErr] = useState('');
  if (!typos || typos.length === 0) return null;

  async function apply() {
    if (!confirm(`${typos.length} yazım hatası düzeltilip Trendyol'da CANLI güncellenecek (başlık/açıklama). Onaylıyor musun?`)) return;
    setState('applying'); setErr('');
    try {
      const r = await fetch('/api/trendyol/fix-content', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ barcode, title: correctedTitle, description: correctedDesc }) });
      const d = await r.json();
      if (d.error) { setErr(d.error); setState('idle'); } else setState('done');
    } catch (e) { setErr(String(e.message || e)); setState('idle'); }
  }

  return (
    <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
      <h2 style={{ color: '#92400e' }}>✍️ Yazım / imla hataları ({typos.length})</h2>
      {state === 'done' ? (
        <p style={{ color: '#16a34a', fontWeight: 500, margin: 0 }}>✓ Düzeltme Trendyol'a gönderildi — birkaç dakikada yansır.</p>
      ) : (
        <>
          <p className="sub" style={{ margin: '0 0 8px' }}>Başlık/açıklamada tespit edilen hatalar. "Uygula" ile düzeltilmiş hali Trendyol'a yazılır — sadece hatalar düzeltilir, içerik korunur.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {typos.map((t, i) => (
              <span key={i} style={{ fontSize: 12.5, padding: '3px 9px', borderRadius: 8, background: '#fff', border: '1px solid #fde68a' }}>
                <span style={{ color: '#dc2626', textDecoration: 'line-through' }}>{t.yanlis}</span> → <b style={{ color: '#16a34a' }}>{t.dogru}</b> <span style={{ color: '#a8a29e', fontSize: 11 }}>({t.yer})</span>
              </span>
            ))}
          </div>
          {err && <p style={{ color: '#dc2626', fontSize: 13, margin: '0 0 8px' }}>⚠ {err}</p>}
          <button onClick={apply} disabled={state === 'applying'}
            style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: state === 'applying' ? '#a8a29e' : '#ea580c', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            {state === 'applying' ? 'Uygulanıyor…' : "🚀 Düzeltmeyi Trendyol'a uygula"}
          </button>
        </>
      )}
    </div>
  );
}
