'use client';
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

export default function Advice({ body, at }) {
  if (!body) return null;
  const when = at ? new Date(at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : null;
  return (
    <div className="card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
      <h2>💡 Aylık hero ürün tavsiyesi{when ? <span style={{ fontSize: 12, fontWeight: 400, color: '#4d7c0f' }}> · {when}</span> : null}</h2>
      <div style={{ fontSize: 13 }}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MDC}>{body}</ReactMarkdown>
      </div>
    </div>
  );
}
