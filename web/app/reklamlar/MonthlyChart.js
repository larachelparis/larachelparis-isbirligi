'use client';
import { useState } from 'react';
import { tl, num } from '../../lib/ui';

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const PLAT = {
  google: { ad: 'Google Ads', c: '#4285f4' },
  meta: { ad: 'Meta', c: '#0866ff' },
  tiktok: { ad: 'TikTok', c: '#57534e' },
};

// rows: ad_monthly satırları [{platform, month, spend, conversions, impressions, clicks}]
export default function MonthlyChart({ rows }) {
  const [hover, setHover] = useState(null);
  if (!rows?.length) return null;

  const months = [...new Set(rows.map((r) => r.month))].sort();
  const plats = Object.keys(PLAT).filter((p) => rows.some((r) => r.platform === p && Number(r.spend) > 0));
  const byMonth = months.map((mo) => {
    const t = new Date(mo);
    return {
      month: mo,
      kisa: `${AY_KISA[t.getMonth()]} ${String(t.getFullYear()).slice(2)}`,
      tam: `${AY[t.getMonth()]} ${t.getFullYear()}`,
      data: Object.fromEntries(plats.map((p) => [p, rows.find((r) => r.platform === p && r.month === mo)])),
    };
  });

  const W = 700, H = 240, padL = 46, padR = 10, padT = 14, padB = 26;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const maxV = Math.max(...rows.map((r) => Number(r.spend)), 1);
  const bandW = chartW / months.length;
  const barW = Math.min(26, (bandW - 14) / plats.length);
  const yOf = (v) => padT + chartH - (v / maxV) * chartH;
  const yFmt = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.0', '')}M` : `${Math.round(v / 1000)}B`);
  const yTicks = 4;

  const h = hover === null ? null : byMonth[hover];
  const tipLeft = hover === null ? 0 : ((padL + hover * bandW + bandW / 2) / W) * 100;

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>Ay bazlı reklam harcaması</h2>
        {plats.map((p) => (
          <span key={p} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#57534e' }}>
            <span style={{ width: 9, height: 9, borderRadius: 3, background: PLAT[p].c }} />{PLAT[p].ad}
          </span>
        ))}
      </div>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }} onMouseLeave={() => setHover(null)}>
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const v = (maxV / yTicks) * i;
            return (
              <g key={i}>
                <line x1={padL} x2={W - padR} y1={yOf(v)} y2={yOf(v)} stroke="#f5f5f4" strokeWidth="1" />
                <text x={padL - 6} y={yOf(v) + 3.5} textAnchor="end" fontSize="10" fill="#a8a29e">{yFmt(v)}</text>
              </g>
            );
          })}
          {byMonth.map((m, i) => {
            const x0 = padL + i * bandW;
            const groupW = plats.length * barW + (plats.length - 1) * 2;
            return (
              <g key={m.month} onMouseEnter={() => setHover(i)}>
                {hover === i && <rect x={x0} y={padT} width={bandW} height={chartH} fill="#78716c" opacity="0.07" rx="6" />}
                {plats.map((p, j) => {
                  const v = Number(m.data[p]?.spend || 0);
                  const bh = Math.max(((v / maxV) * chartH), v > 0 ? 2 : 0);
                  const bx = x0 + (bandW - groupW) / 2 + j * (barW + 2);
                  const by = padT + chartH - bh;
                  return v > 0 && (
                    // data ucu 4px yuvarlak, taban düz: alt köşeleri chartH sınırında kırp
                    <g key={p} clipPath={undefined}>
                      <path d={`M${bx},${by + 4} q0,-4 4,-4 h${barW - 8} q4,0 4,4 v${bh - 4} h${-barW} Z`} fill={PLAT[p].c} />
                    </g>
                  );
                })}
                <text x={x0 + bandW / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill={hover === i ? '#44403c' : '#a8a29e'}>{m.kisa}</text>
                <rect x={x0} y={padT} width={bandW} height={chartH + padB} fill="transparent" />
              </g>
            );
          })}
        </svg>
        {h && (
          <div style={{
            position: 'absolute', top: 6, left: `${Math.min(Math.max(tipLeft, 14), 72)}%`, transform: 'translateX(-14%)',
            background: '#fff', border: '1px solid #e7e5e4', borderRadius: 10, boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
            padding: '9px 12px', fontSize: 12.5, pointerEvents: 'none', minWidth: 190, zIndex: 5,
          }}>
            <p style={{ margin: '0 0 5px', fontWeight: 600, color: '#292524' }}>{h.tam}</p>
            {plats.map((p) => {
              const d = h.data[p];
              return d && Number(d.spend) > 0 ? (
                <div key={p} style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '1.5px 0' }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: PLAT[p].c, alignSelf: 'center', flexShrink: 0 }} />
                  <span style={{ color: '#57534e' }}>{PLAT[p].ad}</span>
                  <span style={{ marginLeft: 'auto', fontWeight: 600, color: '#292524' }}>{tl(d.spend)}</span>
                </div>
              ) : null;
            })}
            <div style={{ borderTop: '1px solid #f5f5f4', marginTop: 5, paddingTop: 5, color: '#57534e' }}>
              Toplam <b style={{ color: '#292524' }}>{tl(plats.reduce((s, p) => s + Number(h.data[p]?.spend || 0), 0))}</b>
              <span style={{ display: 'block', marginTop: 2 }}>
                Tıklama {num(plats.reduce((s, p) => s + Number(h.data[p]?.clicks || 0), 0))} · Gösterim {num(plats.reduce((s, p) => s + Number(h.data[p]?.impressions || 0), 0))}
              </span>
            </div>
          </div>
        )}
      </div>
      <p className="sub" style={{ margin: '6px 0 0' }}>Aylık toplam harcama, platform bazında. Ayın üzerine gel — detaylar açılır.</p>
    </div>
  );
}
