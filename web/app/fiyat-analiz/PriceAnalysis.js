'use client';
import { useState, Fragment } from 'react';

const tl = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR') + '₺');
const thS = { textAlign: 'left', color: '#78716c', fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.3, padding: '9px 8px', borderBottom: '1px solid #e7e5e4' };
const td = { padding: '8px', borderBottom: '1px solid #f5f5f4', fontSize: 13 };

const fd = (iso) => { if (!iso) return ''; const [, m, d] = iso.split('-'); return `${d}.${m}`; };
function Spark({ data, dates, w = 120, h = 30, color = '#2563eb' }) {
  const max = Math.max(1, ...data);
  const bw = w / data.length;
  return (
    <svg width={w} height={h} style={{ display: 'block' }}>
      {data.map((v, i) => {
        const bh = Math.max(v > 0 ? 1.5 : 0, (v / max) * (h - 2));
        return (
          <g key={i}>
            <rect x={i * bw} y={h - bh} width={Math.max(1, bw - 0.6)} height={bh} rx={0.5} fill={color} opacity={v > 0 ? 0.85 : 0.15} />
            {dates && <rect x={i * bw} y={0} width={bw} height={h} fill="transparent" style={{ cursor: 'default' }}><title>{`${fd(dates[i])}: ${v} adet`}</title></rect>}
          </g>
        );
      })}
    </svg>
  );
}

export default function PriceAnalysis({ rows, priceDays }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('units');
  const [openId, setOpenId] = useState(null);

  const ql = q.trim().toLocaleLowerCase('tr');
  const shown = rows
    .filter((r) => !ql || (r.title || '').toLocaleLowerCase('tr').includes(ql))
    .sort((a, b) => (sort === 'impact' ? Math.abs(b.bestImpact) - Math.abs(a.bestImpact) : b.units30 - a.units30));

  const chip = (v, label) => (
    <button onClick={() => setSort(v)} style={{ padding: '5px 12px', borderRadius: 16, border: `1px solid ${sort === v ? '#2563eb' : '#e7e5e4'}`, background: sort === v ? '#2563eb' : '#fff', color: sort === v ? '#fff' : '#57534e', fontSize: 12.5, cursor: 'pointer' }}>{label}</button>
  );

  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Ürün ara…" style={{ padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, flex: '1 1 220px', maxWidth: 320 }} />
        <span style={{ fontSize: 12, color: '#a8a29e' }}>Sırala:</span>
        {chip('units', '30g satış')}
        {chip('impact', 'Fiyat etkisi')}
        <span style={{ marginLeft: 'auto', fontSize: 12, color: '#a8a29e' }}>{shown.length} ürün · satırı aç → detay</span>
      </div>

      <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
          <thead>
            <tr>
              <th style={{ ...thS, minWidth: 200 }}>Ürün</th>
              <th style={{ ...thS, textAlign: 'right' }}>Güncel fiyat</th>
              <th style={{ ...thS, textAlign: 'right' }}>30g adet</th>
              <th style={{ ...thS, textAlign: 'right' }}>30g gelir</th>
              <th style={thS}>Satış trendi (45g)</th>
              <th style={{ ...thS, textAlign: 'center' }}>Fiyat değişimi</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const open = openId === r.id;
              return (
                <Fragment key={r.id}>
                  <tr onClick={() => setOpenId(open ? null : r.id)} style={{ cursor: 'pointer', background: open ? '#eff6ff' : undefined }}>
                    <td style={td}>
                      <span style={{ color: '#2563eb', fontWeight: 500 }}>{(r.title || '').split('/')[0].trim().slice(0, 44)}</span>
                    </td>
                    <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {tl(r.price)}{r.on_sale && r.list_price ? <span style={{ marginLeft: 5, fontSize: 10.5, color: '#dc2626', fontWeight: 600 }}>indirim</span> : null}
                    </td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{r.units30}</td>
                    <td style={{ ...td, textAlign: 'right', color: '#78716c' }}>{tl(r.rev30)}</td>
                    <td style={td}><Spark data={r.spark} dates={r.sparkDates} /></td>
                    <td style={{ ...td, textAlign: 'center' }}>
                      {r.changes.length === 0
                        ? <span style={{ color: '#cbc9c4' }}>—</span>
                        : <span style={{ fontSize: 12, fontWeight: 700, color: r.bestImpact > 0 ? '#16a34a' : r.bestImpact < 0 ? '#dc2626' : '#78716c' }}>{r.bestImpact > 0 ? '+' : ''}{r.bestImpact}%</span>}
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={6} style={{ padding: '12px 16px', background: '#fafaf9', borderBottom: '1px solid #f5f5f4' }}>
                        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                          <div>
                            <p style={{ margin: '0 0 4px', fontSize: 12, color: '#78716c' }}>Son 45 gün günlük satış (adet)</p>
                            <Spark data={r.spark} dates={r.sparkDates} w={360} h={70} />
                          </div>
                          <div style={{ flex: 1, minWidth: 220 }}>
                            <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 600, color: '#1c1917' }}>Fiyat değişim olayları</p>
                            {r.changes.length === 0
                              ? <p style={{ margin: 0, fontSize: 12.5, color: '#a8a29e' }}>Henüz fiyat değişimi kaydedilmedi. Günlük fiyat izlemesi yeni başladı; değişiklik olunca öncesi/sonrası satış etkisi burada görünecek.</p>
                              : r.changes.map((c, i) => (
                                <div key={i} style={{ fontSize: 12.5, color: '#44403c', padding: '3px 0', borderTop: i ? '1px solid #f0f0f0' : 'none' }}>
                                  <b>{c.date}</b>: {tl(c.from)} → {tl(c.to)} · satış {c.before}/gün → {c.after}/gün
                                  {c.impact != null && <span style={{ marginLeft: 6, fontWeight: 700, color: c.impact > 0 ? '#16a34a' : c.impact < 0 ? '#dc2626' : '#78716c' }}>({c.impact > 0 ? '+' : ''}{c.impact}%)</span>}
                                </div>
                              ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={6} style={{ padding: 16, textAlign: 'center', color: '#a8a29e' }}>Kayıt yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
