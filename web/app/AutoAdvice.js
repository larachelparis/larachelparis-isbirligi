'use client';
import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const MDC = {
  h1: (p) => <p style={{ fontSize: 15, fontWeight: 700, margin: '10px 0 4px', color: '#166534' }} {...p} />,
  h2: (p) => <p style={{ fontSize: 14, fontWeight: 700, margin: '10px 0 4px', color: '#166534' }} {...p} />,
  h3: (p) => <p style={{ fontSize: 13.5, fontWeight: 600, margin: '8px 0 3px', color: '#166534' }} {...p} />,
  p: (p) => <p style={{ margin: '5px 0', color: '#166534' }} {...p} />,
  ul: (p) => <ul style={{ margin: '5px 0', paddingLeft: 18, color: '#166534' }} {...p} />,
  ol: (p) => <ol style={{ margin: '5px 0', paddingLeft: 18, color: '#166534' }} {...p} />,
  li: (p) => <li style={{ margin: '2px 0' }} {...p} />,
  strong: (p) => <strong style={{ fontWeight: 700 }} {...p} />,
};

function ago(iso) {
  if (!iso) return 'hiç';
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m} dk önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.floor(h / 24)} gün önce`;
}

export default function AutoAdvice({ initialBody, initialUpdatedAt, endpoint = '/api/refresh-advice', title = '💡 Güncel değerlendirme', bare = false }) {
  const [body, setBody] = useState(initialBody || '');
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt || null);
  const [loading, setLoading] = useState(false);
  const did = useRef(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch(endpoint, { method: 'POST' });
      const d = await res.json();
      if (!d.error) { setBody(d.body); setUpdatedAt(d.updated_at); }
    } catch { /* sessiz */ }
    setLoading(false);
  }
  useEffect(() => {
    if (did.current) return; did.current = true;
    const stale = !updatedAt || (Date.now() - new Date(updatedAt).getTime()) > 6 * 3600 * 1000;
    if (stale) refresh();
  }, []);

  const inner = (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        {!bare && <h2 style={{ color: '#166534', margin: 0 }}>{title}</h2>}
        <span style={{ fontSize: 11.5, color: '#15803d', opacity: 0.8 }}>{loading ? 'güncelleniyor…' : `son güncelleme: ${ago(updatedAt)}`}</span>
        <button onClick={refresh} disabled={loading} title="Tavsiyeleri yeniden üret"
          style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 7, border: '1px solid #bbf7d0', background: '#fff', color: '#16a34a', fontSize: 12, cursor: loading ? 'default' : 'pointer' }}>
          {loading ? '…' : '🔄 Yenile'}
        </button>
      </div>
      {body
        ? <div style={{ fontSize: 13.5, lineHeight: 1.6 }}><ReactMarkdown remarkPlugins={[remarkGfm]} components={MDC}>{body}</ReactMarkdown></div>
        : <p className="sub" style={{ margin: 0, color: '#15803d' }}>{loading ? 'Güncel verilere göre tavsiyeler hazırlanıyor…' : 'Henüz oluşturulmadı — "Yenile"ye bas.'}</p>}
    </>
  );
  if (bare) return inner;
  return <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>{inner}</div>;
}
