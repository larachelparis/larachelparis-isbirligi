'use client';
import { useState } from 'react';

export default function ReviewReply({ review }) {
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [pub, setPub] = useState('');

  async function gen() {
    setLoading(true); setErr(''); setCopied(false); setPub('');
    try {
      const r = await fetch('/api/review-reply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(review) });
      const d = await r.json();
      if (d.error) setErr(d.error); else setReply(d.reply);
    } catch (e) { setErr('Hata: ' + (e.message || e)); }
    setLoading(false);
  }
  function copy() { navigator.clipboard.writeText(reply); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  async function publish() {
    if (!confirm('Bu cevap Judge.me\'de yorumun altında herkese açık yayınlanacak. Onaylıyor musun?')) return;
    setPub('loading'); setErr('');
    try {
      const r = await fetch('/api/review-publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reviewId: review.reviewId, content: reply }) });
      const d = await r.json();
      if (d.error) { setErr(d.error); setPub(''); } else setPub('done');
    } catch (e) { setErr('Hata: ' + (e.message || e)); setPub(''); }
  }

  return (
    <div style={{ marginTop: 6 }}>
      <button onClick={gen} disabled={loading}
        style={{ padding: '5px 11px', borderRadius: 7, border: 'none', background: loading ? '#a8a29e' : '#16a34a', color: '#fff', fontSize: 12, fontWeight: 500, cursor: loading ? 'default' : 'pointer' }}>
        {loading ? 'Yazılıyor…' : '✍️ AI cevap taslağı'}
      </button>
      {err && <p style={{ color: '#dc2626', fontSize: 12, margin: '6px 0 0' }}>{err}</p>}
      {reply && (
        <div style={{ marginTop: 8 }}>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} disabled={pub === 'done'}
            style={{ width: '100%', minHeight: 90, padding: 10, borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13, lineHeight: 1.5, resize: 'vertical', background: pub === 'done' ? '#f5f5f4' : '#fff' }} />
          {pub === 'done' ? (
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#16a34a', fontWeight: 500 }}>✓ Judge.me'de yayınlandı</p>
          ) : (
            <div style={{ display: 'flex', gap: 8, marginTop: 4, alignItems: 'center' }}>
              <button onClick={publish} disabled={pub === 'loading'}
                style={{ padding: '5px 14px', borderRadius: 6, border: 'none', background: pub === 'loading' ? '#a8a29e' : '#2563eb', color: '#fff', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}>
                {pub === 'loading' ? 'Yayınlanıyor…' : '🚀 Judge.me\'de yayınla'}
              </button>
              <button onClick={copy} style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid #e7e5e4', background: copied ? '#f0fdf4' : '#fff', color: copied ? '#16a34a' : '#1c1917', fontSize: 12, cursor: 'pointer' }}>
                {copied ? '✓ Kopyalandı' : 'Kopyala'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
