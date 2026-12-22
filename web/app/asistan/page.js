'use client';
import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const MDC = {
  h1: (p) => <p style={{ fontSize: 16, fontWeight: 700, margin: '10px 0 4px' }} {...p} />,
  h2: (p) => <p style={{ fontSize: 15, fontWeight: 700, margin: '10px 0 4px' }} {...p} />,
  h3: (p) => <p style={{ fontSize: 14, fontWeight: 600, margin: '8px 0 3px' }} {...p} />,
  p: (p) => <p style={{ margin: '6px 0' }} {...p} />,
  ul: (p) => <ul style={{ margin: '6px 0', paddingLeft: 20 }} {...p} />,
  ol: (p) => <ol style={{ margin: '6px 0', paddingLeft: 20 }} {...p} />,
  li: (p) => <li style={{ margin: '2px 0' }} {...p} />,
  strong: (p) => <strong style={{ fontWeight: 700 }} {...p} />,
  a: (p) => <a style={{ color: '#2563eb' }} target="_blank" rel="noreferrer" {...p} />,
  hr: () => <hr style={{ border: 'none', borderTop: '1px solid #e7e5e4', margin: '8px 0' }} />,
  code: (p) => <code style={{ background: '#e7e5e4', padding: '1px 4px', borderRadius: 4, fontSize: 12 }} {...p} />,
  table: (p) => <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%', margin: '8px 0', fontSize: 12.5 }} {...p} /></div>,
  th: (p) => <th style={{ border: '1px solid #e7e5e4', padding: '6px 8px', background: '#eef2ff', textAlign: 'left' }} {...p} />,
  td: (p) => <td style={{ border: '1px solid #e7e5e4', padding: '6px 8px' }} {...p} />,
};
function MD({ children }) { return <ReactMarkdown remarkPlugins={[remarkGfm]} components={MDC}>{children}</ReactMarkdown>; }

function extractPricing(content) {
  const m = content.match(/```pricing\s*([\s\S]*?)```/);
  if (!m) return { text: content, intent: null };
  let intent = null;
  try { intent = JSON.parse(m[1].trim()); } catch {}
  return { text: content.replace(m[0], '').trim(), intent };
}

function extractTasks(content) {
  const tasks = [];
  let text = content;
  for (const m of content.matchAll(/```task\s*([\s\S]*?)```/g)) {
    try { tasks.push(JSON.parse(m[1].trim())); } catch {}
    text = text.replace(m[0], '');
  }
  return { text: text.trim(), tasks };
}

function extractInfluencers(content) {
  const groups = [];
  let text = content;
  for (const m of content.matchAll(/```influencer\s*([\s\S]*?)```/g)) {
    try {
      const p = JSON.parse(m[1].trim());
      const arr = Array.isArray(p) ? p : (p.influencers || [p]);
      const clean = arr.filter((x) => x && (x.full_name || x.ig_handle));
      if (clean.length) groups.push(clean);
    } catch {}
    text = text.replace(m[0], '');
  }
  return { text: text.trim(), influencerGroups: groups };
}

const SEV_TR = { info: 'Normal', warning: 'Önemli', critical: 'Kritik' };
const SEV_C = { info: '#0891b2', warning: '#d97706', critical: '#dc2626' };

function TaskAction({ task }) {
  const [state, setState] = useState('ready'); // ready | adding | done | error
  const [err, setErr] = useState('');
  const [names, setNames] = useState(null);
  async function add() {
    setState('adding');
    try {
      const r = await fetch('/api/task-add', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(task) });
      const d = await r.json();
      if (d.error) { setErr(d.error); setState('error'); }
      else { setNames(d.assigneeNames || []); setState('done'); }
    } catch (e) { setErr(String(e.message || e)); setState('error'); }
  }
  const box = { marginTop: 10, border: '1px solid #bfdbfe', borderRadius: 10, padding: 12, background: '#eff6ff' };
  if (state === 'done') return (
    <div style={{ ...box, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
      <p style={{ margin: 0, fontSize: 13.5, color: '#166534' }}>✓ "{task.title}" Yapılacaklar'a eklendi{names?.length ? ` · sorumlu: ${names.join(', ')}` : ''}. <a href="/#isler" style={{ color: '#16a34a', fontWeight: 600 }}>Genel Bakış →</a></p>
    </div>
  );
  return (
    <div style={box}>
      <p style={{ margin: '0 0 4px', fontSize: 13.5, fontWeight: 600, color: '#1d4ed8' }}>📋 Yeni görev önizleme</p>
      <p style={{ margin: 0, fontSize: 13.5, color: '#1c1917' }}><b>{task.title}</b></p>
      {task.detail && <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#57534e' }}>{task.detail}</p>}
      <p style={{ margin: '5px 0 0', fontSize: 12, color: '#57534e' }}>
        Bölüm: <b>{task.section || 'Asistan'}</b> · Önem: <b style={{ color: SEV_C[task.severity] || SEV_C.info }}>{SEV_TR[task.severity] || 'Normal'}</b> · Sorumlu: <b>{(task.assignees || []).length ? task.assignees.join(', ') : 'atanmamış (herkes)'}</b>
      </p>
      {state === 'error' && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#dc2626' }}>⚠ {err}</p>}
      <button onClick={add} disabled={state === 'adding'}
        style={{ marginTop: 9, padding: '7px 15px', borderRadius: 8, border: 'none', background: state === 'adding' ? '#a8a29e' : '#2563eb', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
        {state === 'adding' ? 'Ekleniyor…' : '✔ Onayla ve ekle'}
      </button>
    </div>
  );
}

function InfluencerAction({ list }) {
  const [state, setState] = useState('ready'); // ready | saving | done | error
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const fmt = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('tr-TR'));
  async function save() {
    setState('saving');
    try {
      const r = await fetch('/api/influencer-apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ influencers: list }) });
      const d = await r.json();
      if (d.error) { setErr(d.error); setState('error'); } else { setRes(d); setState('done'); }
    } catch (e) { setErr(String(e.message || e)); setState('error'); }
  }
  const box = { marginTop: 10, border: '1px solid #ddd6fe', borderRadius: 10, padding: 12, background: '#f5f3ff' };
  if (state === 'done') return (
    <div style={{ ...box, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
      <p style={{ margin: 0, fontSize: 13.5, color: '#166534' }}>✓ {res.inserted} yeni eklendi{res.updated ? `, ${res.updated} güncellendi` : ''}. <a href="/influencer" style={{ color: '#16a34a', fontWeight: 600 }}>İşbirliği / Influencer →</a></p>
    </div>
  );
  return (
    <div style={box}>
      <p style={{ margin: '0 0 6px', fontSize: 13.5, fontWeight: 600, color: '#6d28d9' }}>✎ {list.length} influencer önizleme — panele kaydedilecek (Manuel)</p>
      <div style={{ maxHeight: 200, overflowY: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead><tr style={{ color: '#6d28d9', textAlign: 'left' }}>
            <th style={{ fontWeight: 600, padding: '3px 4px' }}>Ad</th><th style={{ fontWeight: 600 }}>Instagram</th><th style={{ fontWeight: 600, textAlign: 'right' }}>Takipçi</th>
          </tr></thead>
          <tbody>
            {list.slice(0, 60).map((x, j) => (
              <tr key={j} style={{ borderTop: '1px solid #ede9fe' }}>
                <td style={{ padding: '3px 4px' }}>{x.full_name || '—'}</td>
                <td style={{ color: '#7c3aed' }}>{x.ig_handle ? '@' + String(x.ig_handle).replace(/^@/, '') : '—'}</td>
                <td style={{ textAlign: 'right' }}>{fmt(x.ig_followers)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {state === 'error' && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#dc2626' }}>⚠ {err}</p>}
      <button onClick={save} disabled={state === 'saving'}
        style={{ marginTop: 9, padding: '7px 15px', borderRadius: 8, border: 'none', background: state === 'saving' ? '#a8a29e' : '#7c3aed', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
        {state === 'saving' ? 'Kaydediliyor…' : `✔ Onayla ve kaydet (${list.length})`}
      </button>
      <p style={{ margin: '6px 0 0', fontSize: 11.5, color: '#8b7cc4' }}>Aynı Instagram kullanıcı adı panelde varsa güncellenir, yoksa yeni eklenir.</p>
    </div>
  );
}

function PricingAction({ intent }) {
  const [state, setState] = useState('loading');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetch('/api/trendyol/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(intent) })
      .then((r) => r.json()).then((d) => { if (d.error) { setErr(d.error); setState('error'); } else { setData(d); setState(d.count ? 'ready' : 'empty'); } })
      .catch((e) => { setErr(String(e.message || e)); setState('error'); });
  }, []);
  async function apply() {
    if (!confirm(`${data.count} üründe fiyat/stok Trendyol'da CANLI değişecek (yukarıdaki tabloda eski→yeni). Değişikliği onaylıyor musun?`)) return;
    setState('applying');
    try {
      const r = await fetch('/api/trendyol/apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: data.items }) });
      const d = await r.json();
      if (d.error) { setErr(d.error); setState('error'); } else { setData((p) => ({ ...p, result: d })); setState('done'); }
    } catch (e) { setErr(String(e.message || e)); setState('error'); }
  }
  const box = { marginTop: 10, border: '1px solid #fed7aa', borderRadius: 10, padding: 12, background: '#fff7ed' };
  if (state === 'loading') return <div style={box}><p style={{ margin: 0, fontSize: 13, color: '#9a3412' }}>Trendyol'dan eşleşen ürünler ve fiyatlar alınıyor…</p></div>;
  if (state === 'error') return <div style={box}><p style={{ margin: 0, fontSize: 13, color: '#dc2626' }}>⚠ {err}</p></div>;
  if (state === 'empty') return <div style={box}><p style={{ margin: 0, fontSize: 13, color: '#9a3412' }}>"{data.filter}" için değişecek ürün bulunamadı.</p></div>;
  if (state === 'done') return <div style={{ ...box, background: '#f0fdf4', borderColor: '#bbf7d0' }}><p style={{ margin: 0, fontSize: 13.5, color: '#166534' }}>✓ {data.result.applied} ürün Trendyol'a gönderildi{data.result.skippedLocked ? ` (${data.result.skippedLocked} kilitli atlandı)` : ''}. Batch: {data.result.batchId}. Birkaç dakikada yansır.</p></div>;
  return (
    <div style={box}>
      <p style={{ margin: '0 0 8px', fontSize: 13.5, fontWeight: 600, color: '#9a3412' }}>🟠 Önizleme · {data.count} ürün — Trendyol'da CANLI değişecek</p>
      <div style={{ maxHeight: 220, overflowY: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead><tr style={{ color: '#9a3412', textAlign: 'left' }}>
            <th style={{ fontWeight: 600, padding: '3px 4px' }}>Ürün</th><th style={{ fontWeight: 600, textAlign: 'right' }}>Fiyat</th><th style={{ fontWeight: 600, textAlign: 'right' }}>Stok</th>
          </tr></thead>
          <tbody>
            {data.items.map((i) => (
              <tr key={i.barcode} style={{ borderTop: '1px solid #fed7aa' }}>
                <td style={{ padding: '4px' }}>{i.title.slice(0, 36)}{i.locked ? ' 🔒' : ''}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{i.current.salePrice !== i.next.salePrice ? <><span style={{ color: '#a8a29e' }}>{i.current.salePrice}</span> → <b>{i.next.salePrice}</b></> : i.current.salePrice}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{i.current.quantity !== i.next.quantity ? <><span style={{ color: '#a8a29e' }}>{i.current.quantity}</span> → <b>{i.next.quantity}</b></> : i.current.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button onClick={apply} disabled={state === 'applying'}
        style={{ marginTop: 10, padding: '8px 16px', borderRadius: 8, border: 'none', background: state === 'applying' ? '#a8a29e' : '#ea580c', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
        {state === 'applying' ? 'Uygulanıyor…' : `🚀 Onayla ve uygula (${data.count})`}
      </button>
    </div>
  );
}

const ONERILER = [
  'Bu ay neye odaklanmalıyım?',
  'Hangi reklam kampanyasını durdurayım?',
  'Web satışını nasıl büyütürüm?',
  'En kârlı ürünlerim hangileri?',
  'Hangi ürüne Trendyol reklamı vereyim?',
  'SEO için ilk 3 adım ne olmalı?',
];

const STORE_KEY = 'asistan_chat_v2';

export default function Asistan() {
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [attach, setAttach] = useState(null);     // {name, rowInfo, text, truncated}
  const [uploading, setUploading] = useState(false);
  const endRef = useRef(null);
  const fileRef = useRef(null);
  // Oturum boyunca sohbeti koru — başka sayfaya geçip dönünce silinmesin
  useEffect(() => {
    try {
      sessionStorage.removeItem('asistan_chat'); // eski test verisini kalıcı temizle
      const s = sessionStorage.getItem(STORE_KEY); if (s) setMsgs(JSON.parse(s));
    } catch {}
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(msgs)); } catch {}
  }, [msgs, hydrated]);
  // Sadece kullanıcı mesaj gönderince sohbetin sonuna kay — sayfa açılışında/geçişte ekranı kaydırma
  const scrollToEnd = () => requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));

  function clearChat() {
    setMsgs([]);
    try { sessionStorage.removeItem(STORE_KEY); } catch {}
  }

  async function onFile(e) {
    const f = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!f) return;
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('file', f);
      const r = await fetch('/api/assistant-file', { method: 'POST', body: fd });
      const d = await r.json();
      if (d.error) alert('Dosya okunamadı: ' + d.error);
      else setAttach(d);
    } catch (err) { alert('Yükleme hatası: ' + (err.message || err)); }
    setUploading(false);
  }

  async function send(text) {
    const q = (text ?? input).trim();
    if ((!q && !attach) || loading) return;
    setInput('');
    const um = { role: 'user', content: q || `📎 ${attach.name}` };
    if (attach) { um.fileName = attach.name; um.fileInfo = (attach.rowInfo || '') + (attach.truncated ? ' · kırpıldı' : ''); um.fileText = attach.text; }
    const next = [...msgs, um];
    setMsgs(next);
    setAttach(null);
    setLoading(true);
    scrollToEnd();
    // Ekli dosya metnini modele gonderilen mesaj icerigine kat (baloncukta gorunmez)
    const apiMessages = next.map((m) => ({
      role: m.role,
      content: m.content + (m.fileText ? `\n\n[Ekli dosya: ${m.fileName}]\n\`\`\`\n${m.fileText}\n\`\`\`` : ''),
    }));
    try {
      const r = await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: apiMessages }) });
      const d = await r.json();
      setMsgs([...next, { role: 'assistant', content: d.error ? '⚠️ ' + d.error : d.reply }]);
    } catch (e) {
      setMsgs([...next, { role: 'assistant', content: '⚠️ Hata: ' + (e.message || e) }]);
    }
    setLoading(false);
    scrollToEnd();
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Asistan</h1>
        {msgs.length > 0 && (
          <button onClick={clearChat} title="Sohbeti temizle"
            style={{ marginLeft: 'auto', padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', color: '#78716c', fontSize: 12.5, cursor: 'pointer' }}>
            🗑 Sohbeti temizle
          </button>
        )}
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>mineaderm'in tüm verisini bilen pazarlama asistanın. Satış, reklam, SEO, sosyal, ürün, müşteri — sor, yorumlasın ve yönlendirsin. <b style={{ color: '#7c3aed' }}>📎 Excel/CSV ekleyebilir</b> (ör. influencer tablosu) ve <b style={{ color: '#7c3aed' }}>influencer ekleme/güncellemeyi onayınla</b> yaptırabilirsin. <b style={{ color: '#3a6885' }}>Sohbet oturum boyunca saklanır</b>.</p>

      <div className="card" style={{ minHeight: 380, display: 'flex', flexDirection: 'column' }}>
        {msgs.length === 0 && (
          <div style={{ flex: 1 }}>
            <p className="sub" style={{ marginTop: 0 }}>Örnek sorular:</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {ONERILER.map((o) => (
                <button key={o} onClick={() => send(o)} disabled={loading}
                  style={{ padding: '6px 12px', borderRadius: 16, border: '1px solid #e7e5e4', background: '#fff', color: '#2563eb', fontSize: 13, cursor: 'pointer' }}>{o}</button>
              ))}
            </div>
          </div>
        )}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {msgs.map((m, i) => (
            <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
              <div style={{ fontSize: 14, lineHeight: 1.6, padding: '10px 13px', borderRadius: 12,
                background: m.role === 'user' ? '#2563eb' : '#f5f5f4', color: m.role === 'user' ? '#fff' : '#1c1917' }}>
                {m.role === 'user'
                  ? (<>
                      <span style={{ whiteSpace: 'pre-wrap' }}>{m.content}</span>
                      {m.fileName && <div style={{ marginTop: 6, fontSize: 12, opacity: 0.9 }}>📎 {m.fileName}{m.fileInfo ? ` · ${m.fileInfo}` : ''}</div>}
                    </>)
                  : (() => {
                    const { text: t1, intent } = extractPricing(m.content);
                    const { text: t2, tasks } = extractTasks(t1);
                    const { text, influencerGroups } = extractInfluencers(t2);
                    return (<>{text && <MD>{text}</MD>}{intent && <PricingAction intent={intent} />}{tasks.map((tk, j) => <TaskAction key={j} task={tk} />)}{influencerGroups.map((g, j) => <InfluencerAction key={'inf' + j} list={g} />)}</>);
                  })()}
              </div>
            </div>
          ))}
          {loading && <div style={{ alignSelf: 'flex-start', fontSize: 13, color: '#a8a29e', padding: '4px 2px' }}>Düşünüyor…</div>}
          <div ref={endRef} />
        </div>

        {(attach || uploading) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
            {uploading
              ? <span style={{ fontSize: 12.5, color: '#a8a29e' }}>📎 Dosya okunuyor…</span>
              : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '5px 10px', borderRadius: 8, background: '#f5f3ff', border: '1px solid #ddd6fe', fontSize: 12.5, color: '#6d28d9' }}>
                  📎 <b>{attach.name}</b>{attach.rowInfo ? ` · ${attach.rowInfo}` : ''}{attach.truncated ? ' · (kırpıldı)' : ''}
                  <button type="button" onClick={() => setAttach(null)} title="Kaldır" style={{ border: 'none', background: 'none', color: '#7c3aed', cursor: 'pointer', fontSize: 13 }}>✕</button>
                </span>
              )}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt,.md,.json,.log" onChange={onFile} style={{ display: 'none' }} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={loading || uploading} title="Excel/CSV/metin ekle"
            style={{ padding: '11px 14px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', color: '#57534e', fontSize: 16, cursor: loading || uploading ? 'default' : 'pointer' }}>📎</button>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={attach ? 'Dosyayla ne yapayım? (örn: bunları influencer listesine ekle)' : 'Sorunu yaz…'} disabled={loading}
            style={{ flex: 1, padding: '11px 13px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 14 }} />
          <button type="submit" disabled={loading || (!input.trim() && !attach)}
            style={{ padding: '11px 18px', borderRadius: 8, border: 'none', background: loading || (!input.trim() && !attach) ? '#a8a29e' : '#2563eb', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Gönder</button>
        </form>
      </div>
      <p className="sub" style={{ marginTop: 4 }}>Cevaplar canlı panel verisine dayanır. Tavsiyeler yön gösterir; Trendyol/reklam değişiklikleri senin onayınla.</p>
    </>
  );
}
