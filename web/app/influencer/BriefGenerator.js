'use client';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BRAND } from '../../lib/brand';

const inS = { padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };

const MDC = {
  h1: (p) => <p style={{ fontSize: 15.5, fontWeight: 700, margin: '12px 0 4px', color: '#4c1d95' }} {...p} />,
  h2: (p) => <p style={{ fontSize: 14.5, fontWeight: 700, margin: '12px 0 4px', color: '#4c1d95' }} {...p} />,
  h3: (p) => <p style={{ fontSize: 13.5, fontWeight: 600, margin: '10px 0 3px', color: '#5b21b6' }} {...p} />,
  p: (p) => <p style={{ margin: '5px 0', color: '#292524' }} {...p} />,
  ul: (p) => <ul style={{ margin: '5px 0', paddingLeft: 18, color: '#292524' }} {...p} />,
  ol: (p) => <ol style={{ margin: '5px 0', paddingLeft: 18, color: '#292524' }} {...p} />,
  li: (p) => <li style={{ margin: '2px 0' }} {...p} />,
  strong: (p) => <strong style={{ fontWeight: 700, color: '#1c1917' }} {...p} />,
  hr: () => <hr style={{ border: 'none', borderTop: '1px solid #e7e5e4', margin: '10px 0' }} />,
  table: (p) => <table style={{ borderCollapse: 'collapse', margin: '8px 0', width: '100%', fontSize: 12.5 }} {...p} />,
  th: (p) => <th style={{ border: '1px solid #e7e5e4', background: '#f5f3ff', color: '#4c1d95', padding: '5px 8px', textAlign: 'left', fontWeight: 600 }} {...p} />,
  td: (p) => <td style={{ border: '1px solid #e7e5e4', padding: '5px 8px', verticalAlign: 'top' }} {...p} />,
  blockquote: (p) => <blockquote style={{ margin: '6px 0', padding: '4px 12px', borderLeft: '3px solid #ddd6fe', color: '#57534e' }} {...p} />,
  code: (p) => <code style={{ background: '#f5f5f4', borderRadius: 4, padding: '1px 5px', fontSize: 12 }} {...p} />,
};

export default function BriefGenerator({ productTitles = [] }) {
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState('');
  const [goal, setGoal] = useState('');
  const [format, setFormat] = useState('Instagram Reels + Story');
  const [notes, setNotes] = useState('');
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true); setErr(''); setBrief('');
    try {
      const r = await fetch('/api/influencer-brief', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ products, goal, format, notes }) });
      const d = await r.json();
      if (d.error) setErr(d.error); else setBrief(d.brief || '');
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  }

  async function copy() {
    try { await navigator.clipboard.writeText(brief); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }

  return (
    <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, color: '#6d28d9' }}>🤖 AI brief üretici</h2>
        <button onClick={() => setOpen(!open)} style={{ marginLeft: 'auto', padding: '5px 12px', borderRadius: 7, border: '1px solid #ddd6fe', background: '#fff', color: '#7c3aed', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
          {open ? 'Kapat' : 'Brief hazırla'}
        </button>
      </div>
      {!open && <p className="sub" style={{ margin: '4px 0 0' }}>Ürün + hedef gir, içerik üreticisine gönderilmeye hazır işbirliği brief'i üretilsin ("Reklam" etiketi zorunluluğu dahil).</p>}
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input list="briefprods" value={products} onChange={(e) => setProducts(e.target.value)} placeholder={`Ürün(ler) — ör. ${BRAND.ex.product}`} required style={{ ...inS, flex: '2 1 220px' }} />
            <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={`Hedef — ör. ${BRAND.ex.goal}`} style={{ ...inS, flex: '2 1 200px' }} />
            <select value={format} onChange={(e) => setFormat(e.target.value)} style={inS}>
              <option>Instagram Reels + Story</option>
              <option>TikTok video</option>
              <option>YouTube inceleme</option>
              <option>Reels + TikTok (çapraz)</option>
              <option>Story serisi (kullanım günlüğü)</option>
            </select>
          </div>
          <datalist id="briefprods">{productTitles.map((t) => <option key={t} value={t} />)}</datalist>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={`Ek not (ops.) — ör. ${BRAND.ex.note}`} style={inS} />
          <div>
            <button onClick={generate} disabled={busy || !products.trim()}
              style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: busy || !products.trim() ? '#d6d3d1' : '#7c3aed', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              {busy ? 'Üretiliyor…' : 'Brief üret'}
            </button>
          </div>
          {err && <p style={{ margin: 0, fontSize: 12.5, color: '#dc2626' }}>Hata: {err}</p>}
          {brief && (
            <div style={{ background: '#fff', border: '1px solid #e7e5e4', borderRadius: 9, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={copy} style={{ padding: '4px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: copied ? '#16a34a' : '#57534e', fontSize: 12, cursor: 'pointer' }}>
                  {copied ? '✓ Kopyalandı' : '⧉ Kopyala'}
                </button>
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.55 }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={MDC}>{brief}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
