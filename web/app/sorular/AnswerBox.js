'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AnswerBox({ id }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);

  async function draft() {
    setBusy(true); setErr(''); setOpen(true);
    try {
      const r = await fetch('/api/question-draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
      const d = await r.json();
      if (d.error) setErr(d.error); else setText(d.draft || '');
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  }

  async function send() {
    if (!window.confirm('Bu yanıt Trendyol\'da müşteriye herkese açık olarak gönderilecek. Onaylıyor musun?')) return;
    setSending(true); setErr('');
    try {
      const r = await fetch('/api/question-send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, text }) });
      const d = await r.json();
      if (d.error) setErr(d.error);
      else { setSent(true); router.refresh(); }
    } catch (e) { setErr(String(e.message || e)); }
    setSending(false);
  }

  if (sent) return <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#16a34a' }}>✓ Yanıt Trendyol'a gönderildi.</p>;

  return (
    <div style={{ marginTop: 6 }}>
      {!open && (
        <button onClick={draft} disabled={busy}
          style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid #ddd6fe', background: '#f5f3ff', color: '#7c3aed', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
          🤖 AI yanıt taslağı
        </button>
      )}
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <textarea value={busy ? 'Taslak hazırlanıyor…' : text} onChange={(e) => setText(e.target.value)} rows={4} disabled={busy}
            style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13, fontFamily: 'inherit', resize: 'vertical', background: busy ? '#fafaf9' : '#fff' }} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button onClick={send} disabled={busy || sending || text.trim().length < 10}
              style={{ padding: '6px 14px', borderRadius: 7, border: 'none', background: (busy || text.trim().length < 10) ? '#d6d3d1' : '#16a34a', color: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
              {sending ? 'Gönderiliyor…' : 'Onayla ve Trendyol\'a gönder'}
            </button>
            <button onClick={draft} disabled={busy || sending}
              style={{ padding: '6px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#7c3aed', fontSize: 12.5, cursor: 'pointer' }}>
              ↻ Yeni taslak
            </button>
            <button onClick={() => { setOpen(false); setErr(''); }} disabled={sending}
              style={{ padding: '6px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#78716c', fontSize: 12.5, cursor: 'pointer' }}>
              Vazgeç
            </button>
            <span style={{ fontSize: 11.5, color: text.length > 2000 ? '#dc2626' : '#a8a29e' }}>{text.length}/2000</span>
          </div>
          {err && <p style={{ margin: 0, fontSize: 12.5, color: '#dc2626' }}>Hata: {err}</p>}
        </div>
      )}
    </div>
  );
}
