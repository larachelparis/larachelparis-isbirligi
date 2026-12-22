'use client';
import { useState } from 'react';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dlabel = (d) => { const t = new Date(d); return `${t.getDate()} ${AY[t.getMonth()]}`; };
const PLAT = {
  google: { n: 'Google', c: '#4285F4' }, meta: { n: 'Meta', c: '#0866ff' },
  tiktok: { n: 'TikTok', c: '#111' }, youtube: { n: 'YouTube', c: '#ff0000' },
};
const TIP = {
  google_ads: 'Google Ads', influencer: 'Influencer', social: 'Sosyal medya postu',
  meta: 'Meta (Instagram/Facebook)', discount: 'İndirim/kampanya', launch: 'Ürün lansmanı', other: 'Diğer',
};
const EVC = {
  google_ads: '#2563eb', influencer: '#db2777', social: '#d97706',
  meta: '#0866ff', discount: '#16a34a', launch: '#7c3aed', other: '#78716c',
};

function verdict(roas) {
  const r = Number(roas) || 0;
  if (r >= 1.5) return { label: '✅ Kârlı çalışıyor', c: '#16a34a' };
  if (r >= 1) return { label: '🟡 Başabaş üstü', c: '#d97706' };
  if (r >= 0.5) return { label: '🟠 Zayıf', c: '#ea580c' };
  return { label: '🔴 Para yakıyor', c: '#dc2626' };
}

// Eksen için okunabilir para birimi kısaltması
const kisa = (v) => {
  const n = Number(v) || 0;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}B`;
  return String(Math.round(n));
};
const tam = (v) => Number(v || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + '₺';

export default function Chart({ title, sub, days, ads = [], events = [], color }) {
  const [secili, setSecili] = useState(null);
  if (!days || days.length < 2) {
    return <div className="card"><h2>{title}</h2><p className="sub">Yeterli satış verisi yok.</p></div>;
  }

  const W = 700, padL = 58, padR = 16, padT = 20, lineH = 165;
  const xLabelH = 18;
  const rowH = 17;
  const evRows = events.length;
  const evTop = padT + lineH + xLabelH + (evRows ? 16 : 0);
  const H = evTop + evRows * rowH + (evRows ? 4 : 6);
  // Reklamlar SVG'de değil, altta HTML listede (ROAS mini barıyla) gösterilir —
  // SVG barlarının genişliği veri taşımıyordu ve beyaz yazı soluk barda okunmuyordu.
  const maxRoas = Math.max(2, ...ads.map((a) => Number(a.roas) || 0));

  const chartW = W - padL - padR;
  const maxV = Math.max(...days.map((d) => Number(d.v)), 1);
  const stepX = chartW / (days.length - 1);
  const xOf = (i) => padL + i * stepX;
  const yOf = (v) => padT + lineH - (v / maxV) * lineH;
  const poly = days.map((d, i) => `${xOf(i).toFixed(1)},${yOf(Number(d.v)).toFixed(1)}`).join(' ');
  const idxByDate = (dt) => days.findIndex((x) => x.date === dt);
  const lastIdx = days.length - 1;

  // Y ekseni: 4 aralık = 5 çizgi
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ f, v: maxV * f }));
  // X ekseni: en fazla 6 tarih etiketi
  const xAdim = Math.max(1, Math.round((days.length - 1) / 5));
  const xTicks = [];
  for (let i = 0; i < days.length; i += xAdim) xTicks.push(i);
  if (xTicks[xTicks.length - 1] !== lastIdx) xTicks.push(lastIdx);

  // Olayın gün aralığı. Bitiş varsa bar O TARİHTE BİTER; bitiş YOKSA olay devam ediyor
  // sayılır ve bar pencerenin sonuna kadar uzar. Grafik penceresinin dışına taşan uçlar
  // pencereye kırpılır (pencereden önce başlayıp içeride biten olaylar da görünsün).
  const ilkG = days[0].date, sonG = days[lastIdx].date;
  const araligi = (e) => {
    let i = idxByDate(e.start_date);
    if (i < 0) i = e.start_date < ilkG ? 0 : -1;          // önce başlamışsa soldan kırp
    if (i < 0) return { i: -1, j: -1 };                    // tamamen ileride
    const devam = !e.end_date;                             // bitiş girilmemiş = sürüyor
    const bitis = e.end_date || sonG;
    let j = idxByDate(bitis);
    if (j < 0) j = bitis > sonG ? lastIdx : i;             // ileride bitiyorsa sağdan kırp
    return { i, j: Math.max(j, i), devam, kirpikSag: devam || bitis > sonG };
  };

  const sec = (e, n) => setSecili(secili?.id === e.id ? null : { ...e, n: n + 1 });

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="sub" style={{ margin: '0 0 6px' }}>{sub}</p>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }}>
        {/* Y ekseni: kılavuz çizgileri + tutar etiketleri */}
        {yTicks.map((t, k) => {
          const y = padT + lineH - t.f * lineH;
          return (
            <g key={k}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={k === 0 ? '#d6d3d1' : '#f0efec'} strokeWidth="1" />
              <text x={padL - 7} y={y + 3.5} textAnchor="end" fontSize="9.5" fill="#a8a29e">{kisa(t.v)}</text>
            </g>
          );
        })}
        <text x={10} y={padT + lineH / 2} fontSize="9" fill="#a8a29e" transform={`rotate(-90 10 ${padT + lineH / 2})`} textAnchor="middle">Günlük satış (₺)</text>

        {/* Olay bantları + tıklanabilir numaralı rozetler */}
        {events.map((e, n) => {
          const { i, j, kirpikSag } = araligi(e);
          if (i < 0) return null;
          const x = xOf(i), x2 = xOf(j);
          const aktif = secili?.id === e.id;
          return (
            <g key={e.id} onClick={() => sec(e, n)} style={{ cursor: 'pointer' }}>
              <title>{`${n + 1}. ${e.title} — detay için tıkla`}</title>
              {j > i && <rect x={x} y={padT} width={Math.max(x2 - x, 1)} height={lineH} fill="#d97706" opacity={aktif ? 0.2 : 0.1} />}
              <line x1={x} y1={padT} x2={x} y2={padT + lineH} stroke="#b45309" strokeWidth={aktif ? 2 : 1.5} strokeDasharray="4 3" />
              {j > i && !kirpikSag && <line x1={x2} y1={padT} x2={x2} y2={padT + lineH} stroke="#b45309" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.55" />}
              <circle cx={x} cy={padT - 8} r="8.5" fill={aktif ? '#78350f' : '#b45309'} stroke="#fff" strokeWidth="1.5" />
              <text x={x} y={padT - 4.6} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">{n + 1}</text>
            </g>
          );
        })}

        <polyline points={poly} fill="none" stroke={color} strokeWidth="2" />

        {/* X ekseni: tarih etiketleri */}
        {xTicks.map((i) => (
          <g key={i}>
            <line x1={xOf(i)} y1={padT + lineH} x2={xOf(i)} y2={padT + lineH + 4} stroke="#d6d3d1" />
            <text x={xOf(i)} y={padT + lineH + 14} textAnchor={i === 0 ? 'start' : i === lastIdx ? 'end' : 'middle'}
              fontSize="9.5" fill="#78716c">{dlabel(days[i].date)}</text>
          </g>
        ))}

        {/* Olay barları — tarih aralığını kapsar */}
        {evRows > 0 && (
          <text x={padL} y={evTop - 5} fontSize="9.5" fontWeight="600" fill="#a8a29e">OLAYLAR</text>
        )}
        {events.map((e, n) => {
          const { i, j, devam } = araligi(e);
          if (i < 0) return null;
          const x1 = xOf(i), x2 = xOf(j), y = evTop + n * rowH;
          const tekGun = j === i && !devam;
          const w = tekGun ? 6 : Math.max(x2 - x1, 6);
          const aktif = secili?.id === e.id;
          const renk = EVC[e.type] || '#b45309';
          const tarih = devam ? ` (${dlabel(e.start_date)} – devam)` : tekGun ? '' : ` (${dlabel(e.start_date)}–${dlabel(e.end_date)})`;
          const metin = `${n + 1}. ${(e.title || '').slice(0, 40)}${tarih}`;
          // Etiket taşmasın: sığarsa barın sağına; bar yeterince genişse İÇİNE; değilse SOLUNA.
          const tahminiW = metin.length * 5.3;
          const sagaSigar = x1 + w + 5 + tahminiW <= W - padR;
          const iceSigar = w >= tahminiW + 12;
          const tx = sagaSigar ? x1 + w + 5 : iceSigar ? x1 + 6 : x1 - 6;
          const anchor = sagaSigar || iceSigar ? 'start' : 'end';
          const tfill = !sagaSigar && iceSigar ? '#fff' : '#44403c';
          return (
            <g key={e.id} onClick={() => sec(e, n)} style={{ cursor: 'pointer' }}>
              <title>{`${e.title} · ${dlabel(e.start_date)}${e.end_date ? ` – ${dlabel(e.end_date)}` : ' – devam ediyor'}`}</title>
              <rect x={x1} y={y} width={w} height={rowH - 5} rx="3" fill={renk} opacity={aktif ? 1 : 0.8} />
              {devam && (
                <polygon points={`${x1 + w},${y} ${x1 + w + 5},${y + (rowH - 5) / 2} ${x1 + w},${y + rowH - 5}`}
                  fill={renk} opacity={aktif ? 1 : 0.8} />
              )}
              <text x={tx} y={y + rowH - 9} textAnchor={anchor} fontSize="9.5" fontWeight={tfill === '#fff' ? 600 : 400} fill={tfill}>{metin}</text>
            </g>
          );
        })}

      </svg>

      {/* Reklamlar: ROAS'ı gerçekten kodlayan mini barlı liste (bar uzunluğu = ROAS, çizgi = 1.0x başabaş) */}
      {ads.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', color: '#a8a29e' }}>REKLAMLAR</span>
            <span style={{ fontSize: 11, color: '#a8a29e' }}>bar = ROAS · gri çizgi = 1.00x başabaş · son 30 gün</span>
          </div>
          {ads.map((ad) => {
            const v = verdict(ad.roas), paused = ad.status && /pause/i.test(ad.status);
            const plat = PLAT[ad.platform] || { n: ad.platform, c: '#78716c' };
            const roas = Number(ad.roas) || 0;
            const dolgu = Math.min(roas / maxRoas, 1) * 100;
            const esik = Math.min(1 / maxRoas, 1) * 100;
            return (
              <div key={ad.id} title={`${plat.n} · ${ad.name} · ROAS ${roas.toFixed(2)}x`}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderTop: '1px solid #f5f5f4' }}>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: plat.c, width: 46, flexShrink: 0 }}>{plat.n}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: paused ? '#78716c' : '#1c1917',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ad.name}</span>
                {paused && <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 600, color: '#78716c', background: '#f5f5f4', borderRadius: 5, padding: '1px 6px' }}>⏸ durdu</span>}
                <span style={{ position: 'relative', width: 96, height: 8, background: '#f0efec', borderRadius: 4, flexShrink: 0, overflow: 'hidden' }}>
                  <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${dolgu}%`, background: v.c, opacity: paused ? 0.45 : 1, borderRadius: 4 }} />
                  <span style={{ position: 'absolute', left: `${esik}%`, top: -1, bottom: -1, width: 1.5, background: '#a8a29e' }} />
                </span>
                <b style={{ fontSize: 12.5, color: v.c, width: 46, textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{roas.toFixed(2)}x</b>
              </div>
            );
          })}
        </div>
      )}
      {ads.length === 0 && <p className="sub" style={{ margin: '8px 0 0', fontSize: 12 }}>Bu kanala yönlendirilen reklam yok.</p>}

      {/* Tıklanan olayın açıklama penceresi */}
      {secili && (
        <div style={{ marginTop: 10, border: `1px solid ${EVC[secili.type] || '#b45309'}44`, borderLeft: `4px solid ${EVC[secili.type] || '#b45309'}`,
          borderRadius: 10, padding: '12px 14px', background: '#fffdf7' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22,
              borderRadius: 11, background: '#b45309', color: '#fff', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{secili.n}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{secili.title}</p>
              <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#78716c' }}>
                <b>{TIP[secili.type] || 'Diğer'}</b> · {dlabel(secili.start_date)}
                {secili.end_date && secili.end_date !== secili.start_date
                  ? ` – ${dlabel(secili.end_date)} (${Math.round((new Date(secili.end_date) - new Date(secili.start_date)) / 86400000) + 1} gün)`
                  : ' (tek gün)'}
                {secili.channel ? ` · ${secili.channel}` : ''}
                {secili.source === 'auto' ? ' · otomatik eklendi' : ''}
              </p>
              {secili.description && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#44403c' }}>{secili.description}</p>}

              {secili.pct != null && (
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                  Olaydan sonraki 7 gün, öncesine göre{' '}
                  <b style={{ color: secili.pct >= 0 ? '#16a34a' : '#dc2626' }}>
                    {secili.pct >= 0 ? '+' : ''}{secili.pct}%
                  </b>
                  {secili.before != null && secili.after != null && (
                    <span style={{ color: '#78716c' }}> — günlük ortalama {tam(secili.before)} → {tam(secili.after)}</span>
                  )}
                </p>
              )}
              {secili.link && (
                <p style={{ margin: '6px 0 0', fontSize: 12.5 }}>
                  <a href={secili.link} target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>Bağlantıyı aç →</a>
                </p>
              )}
              <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#a8a29e' }}>
                Bu oran korelasyondur, kesin neden-sonuç değildir; aynı dönemde başka etkenler de olabilir.
              </p>
            </div>
            <button onClick={() => setSecili(null)} title="Kapat"
              style={{ border: 'none', background: 'none', color: '#a8a29e', fontSize: 15, cursor: 'pointer' }}>✕</button>
          </div>
        </div>
      )}
      {events.length > 0 && !secili && (
        <p className="sub" style={{ margin: '8px 0 0', fontSize: 12 }}>
          💡 Grafikteki <b>numaralı turuncu rozetlere</b> ya da alttaki <b>olay barlarına</b> tıklayınca olayın detayı ve etkisi açılır.
        </p>
      )}
    </div>
  );
}
