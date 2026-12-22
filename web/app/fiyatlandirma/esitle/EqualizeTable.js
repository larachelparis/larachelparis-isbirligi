'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const tl = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR') + '₺');

export default function EqualizeTable({ rows }) {
  const [sel, setSel] = useState({});           // "key|channel" -> true
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const router = useRouter();

  const id = (r, ch) => `${r.key}|${ch}`;
  const toggle = (k) => setSel((s) => ({ ...s, [k]: !s[k] }));

  const proposals = [];
  for (const r of rows) {
    for (const ch of ['trendyol', 'hepsiburada']) {
      const c = r[ch];
      if (c && c.canApply) proposals.push({ r, ch, c });
    }
  }
  const chosen = proposals.filter((p) => sel[id(p.r, p.ch)]);

  async function apply() {
    if (!chosen.length) return;
    const özet = chosen.map((p) => `• ${p.r.title.slice(0, 30)} → ${p.ch === 'trendyol' ? 'Trendyol' : 'Hepsiburada'}: ${tl(p.c.current)} → ${tl(p.r.target)}`).join('\n');
    if (!confirm(`CANLI KANALA FİYAT YAZILACAK — geri alınamaz.\n\n${chosen.length} değişiklik:\n${özet}\n\nTrendyol'da yazılan LİSTE fiyatıdır; müşterinin göreceği fiyat kampanya oranıyla hesaplanır.\n\nOnaylıyor musun?`)) return;
    setBusy(true); setRes(null);
    try {
      const body = { changes: chosen.map((p) => ({ key: p.r.key, title: p.r.title, channel: p.ch, target: p.r.target })) };
      const r = await fetch('/api/price-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (d.error) setRes({ error: d.error });
      else { setRes({ results: d.results || [] }); setSel({}); router.refresh(); }
    } catch (e) {
      setRes({ error: String(e.message || e) });
    } finally { setBusy(false); }
  }

  if (!proposals.length) {
    return <div className="card"><p className="sub" style={{ margin: 0 }}>Eşitlenecek fiyat farkı yok — ya tüm kanallar hedefle uyumlu ya da uygulanabilir değişiklik bulunmuyor.</p></div>;
  }

  return (
    <>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>Önerilen değişiklikler ({proposals.length})</h2>
          <button onClick={() => setSel(Object.fromEntries(proposals.map((p) => [id(p.r, p.ch), true])))}
            style={{ padding: '4px 10px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12, cursor: 'pointer' }}>Tümünü seç</button>
          <button onClick={() => setSel({})}
            style={{ padding: '4px 10px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12, cursor: 'pointer' }}>Temizle</button>
          <button onClick={apply} disabled={!chosen.length || busy}
            style={{ marginLeft: 'auto', padding: '8px 18px', borderRadius: 9, border: 'none', fontSize: 13, fontWeight: 600,
              background: chosen.length && !busy ? '#dc2626' : '#d6d3d1', color: '#fff', cursor: chosen.length && !busy ? 'pointer' : 'default' }}>
            {busy ? 'Yazılıyor…' : `⚠ Onayla ve uygula (${chosen.length})`}
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 700 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '5px 8px 5px 0' }}></th>
              <th style={{ fontWeight: 400 }}>Ürün</th>
              <th style={{ fontWeight: 400 }}>Kanal</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Şu an</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Hedef (görünen)</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Kanala yazılacak</th>
            </tr></thead>
            <tbody>
              {proposals.map((p) => {
                const k = id(p.r, p.ch);
                const up = p.r.target > p.c.current;
                return (
                  <tr key={k} style={{ borderTop: '1px solid #f5f5f4', background: sel[k] ? '#fffbeb' : undefined }}>
                    <td style={{ padding: '7px 8px 7px 0' }}>
                      <input type="checkbox" checked={!!sel[k]} onChange={() => toggle(k)} />
                    </td>
                    <td style={{ maxWidth: 240 }}>{p.r.title.slice(0, 40)}<span style={{ color: '#a8a29e', fontSize: 10.5, marginLeft: 5 }}>#{p.r.key}</span></td>
                    <td>
                      <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 7,
                        background: p.ch === 'trendyol' ? '#fff5eb' : '#fff3ec', color: p.ch === 'trendyol' ? '#F27A1A' : '#FF6000' }}>
                        {p.ch === 'trendyol' ? 'Trendyol' : 'Hepsiburada'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>{tl(p.c.current)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: up ? '#16a34a' : '#dc2626' }}>
                      {up ? '▲' : '▼'} {tl(p.r.target)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <b>{tl(p.c.write)}</b>
                      {p.ch === 'trendyol' && p.c.ratio != null && (
                        <div style={{ fontSize: 10.5, color: '#d97706' }}>liste · kampanya %{Math.round(p.c.ratio * 100)}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {res?.error && <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}><p style={{ margin: 0, color: '#dc2626', fontSize: 13 }}>✗ {res.error}</p></div>}
      {res?.results && (
        <div className="card">
          <h2>Sonuç</h2>
          {res.results.map((x, i) => (
            <p key={i} style={{ margin: '3px 0', fontSize: 13, color: x.ok ? '#166534' : '#dc2626' }}>
              {x.ok ? '✓' : '✗'} {(x.title || x.key || '').slice(0, 34)} · {x.channel === 'trendyol' ? 'Trendyol' : 'Hepsiburada'} — {x.msg}
            </p>
          ))}
          <p className="sub" style={{ margin: '8px 0 0' }}>Kanallar fiyatı birkaç dakikada işler. Yarınki senkronda yeni fiyatlar listeye ve grafiğe yansır.</p>
        </div>
      )}
    </>
  );
}
