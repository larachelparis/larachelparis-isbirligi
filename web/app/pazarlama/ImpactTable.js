'use client';
import { useState } from 'react';
import { tl } from '../../lib/ui';

const AYK = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dgun = (d) => { const t = new Date(d); return `${t.getDate()} ${AYK[t.getMonth()]}`; };
const CH_RENK = { trendyol: ['#f97316', '#fff7ed'], web: ['#2563eb', '#eff6ff'], hepsiburada: ['#ff6000', '#fff7ed'], genel: ['#57534e', '#f5f5f4'] };

// Karşılaştırma pencereleri. "range" = kampanyanın kendi tarih aralığı, öncesindeki eşit
// uzunluktaki dönemle; tarih aralığı yoksa (tek gün / devam eden) 30 güne düşer.
// Her olay KENDİ kanal serisiyle ölçülür (Trendyol/Web/Hepsiburada/Genel, ürün seçiliyse o ürünler).
const FIXED = [7, 14, 30];

export default function ImpactTable({ dates, events }) {
  const [mode, setMode] = useState('range');
  const idxByDate = (d) => dates.indexOf(d);
  const dayCount = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000) + 1;

  // Sabit pencereleri yalnız yeterli SONRASI verisi varsa göster
  const lastIdx = dates.length - 1;
  const startIdxs = events.map((e) => idxByDate(e.start_date)).filter((i) => i >= 0);
  const latestStartIdx = startIdxs.length ? Math.max(...startIdxs) : -1;
  const daysAfter = latestStartIdx >= 0 ? lastIdx - latestStartIdx : -1;
  const fixedAvail = FIXED.filter((w) => daysAfter >= w - 1);
  const MODES = [{ k: 'range', ad: 'Kampanya aralığı' }, ...fixedAvail.map((w) => ({ k: String(w), ad: `${w} gün` }))];
  const gizli = FIXED.filter((w) => !fixedAvail.includes(w));
  const effMode = MODES.some((m) => m.k === mode) ? mode : 'range';

  // seri boyunca ortalama — null (veri yok) atlanır, n sayılır
  const avgBefore = (series, ref, len) => {
    let s = 0, n = 0;
    for (let k = 1; k <= len; k++) { const j = ref - k; if (j >= 0 && series[j] != null) { s += series[j]; n++; } }
    return { avg: n ? s / n : 0, n };
  };
  const avgFrom = (series, ref, len) => {
    let s = 0, n = 0;
    for (let k = 0; k < len; k++) { const j = ref + k; if (j < series.length && series[j] != null) { s += series[j]; n++; } }
    return { avg: n ? s / n : 0, n };
  };

  const rows = events.map((e) => {
    const ref = idxByDate(e.start_date);
    const hasRange = e.end_date && e.end_date !== e.start_date;
    let len, etiket;
    if (effMode === 'range') {
      if (hasRange) { len = dayCount(e.start_date, e.end_date); etiket = `kampanya · ${len}g`; }
      else { len = 30; etiket = 'aralık yok · 30g'; }
    } else { len = Number(effMode); etiket = `${len}g`; }

    if (ref < 0) return { ...e, len, etiket, before: null, after: null, pct: null, kismi: true };
    const b = avgBefore(e.series, ref, len);
    const a = avgFrom(e.series, ref, len);
    return {
      ...e, len, etiket,
      before: b.n ? Math.round(b.avg) : null,
      after: a.n ? Math.round(a.avg) : null,
      kismi: b.n < len || a.n < len,
      pct: b.avg > 0 && a.n ? Math.round((a.avg - b.avg) / b.avg * 100) : null,
    };
  });

  const chip = (on) => ({
    padding: '5px 12px', borderRadius: 16, border: `1px solid ${on ? '#b45309' : '#e7e5e4'}`,
    background: on ? '#b45309' : '#fff', color: on ? '#fff' : '#57534e', fontSize: 12.5,
    fontWeight: on ? 600 : 400, cursor: 'pointer',
  });
  const oncekiBaslik = effMode === 'range' ? 'Öncesi (eşit dönem)' : `Öncesi (${effMode}g)`;
  const sonraBaslik = effMode === 'range' ? 'Kampanya dönemi' : `Sonrası (${effMode}g)`;
  const eksikEslesme = rows.some((e) => e.eslesen != null && e.eslesen < e.urunSay);

  return (
    <>
      <p className="sub" style={{ margin: '0 0 8px' }}>
        Her olay <b>kendi ölçüm kanalında</b> (Trendyol / Web / Hepsiburada / Genel; ürün seçiliyse yalnız o ürünler) karşılaştırılır:
        sonraki dönem, öncesindeki <b>eşit dönemle</b>. Kanalı olay satırından değiştirebilirsin.
      </p>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11.5, color: '#a8a29e' }}>Karşılaştırma:</span>
        {MODES.map((m) => (
          <button key={m.k} type="button" onClick={() => setMode(m.k)} style={chip(effMode === m.k)}>{m.ad}</button>
        ))}
      </div>
      {gizli.length > 0 && (
        <p className="sub" style={{ margin: '0 0 12px', fontSize: 11.5, color: '#a8a29e' }}>
          {gizli.map((w) => `${w} gün`).join(', ')} penceresi gizli — en yeni kampanyanın sonrasında henüz o kadar gün geçmedi.
        </p>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 680 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0', width: 26 }}>#</th>
            <th style={{ fontWeight: 400 }}>Olay</th>
            <th style={{ fontWeight: 400 }}>Kanal</th>
            <th style={{ fontWeight: 400 }}>Tarih</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Pencere</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>{oncekiBaslik}</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>{sonraBaslik}</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Değişim</th>
          </tr></thead>
          <tbody>
            {rows.map((e, n) => {
              const rk = CH_RENK[e.channel] || CH_RENK.genel;
              return (
                <tr key={e.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 19, height: 19,
                      borderRadius: 10, background: '#b45309', color: '#fff', fontSize: 10.5, fontWeight: 700 }}>{n + 1}</span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{e.title}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className="chip" style={{ background: rk[1], color: rk[0] }}>{e.kanalAd}</span>
                    {e.urunSay > 0 && (
                      <span style={{ fontSize: 11, color: e.eslesen < e.urunSay ? '#dc2626' : '#a8a29e', marginLeft: 4 }}>
                        {e.eslesen < e.urunSay ? `${e.eslesen}/${e.urunSay} ürün` : `${e.urunSay} ürün`}
                      </span>
                    )}
                  </td>
                  <td style={{ color: '#78716c', whiteSpace: 'nowrap' }}>
                    {dgun(e.start_date)}{e.end_date && e.end_date !== e.start_date ? ` – ${dgun(e.end_date)}` : ''}
                  </td>
                  <td style={{ textAlign: 'right', color: '#a8a29e', fontSize: 11.5, whiteSpace: 'nowrap' }}>{e.etiket}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>
                    {e.before != null ? tl(e.before) : '—'}
                    {e.kismi && e.before != null && <span title="Yeterli veri yok — kısmi dönem" style={{ color: '#d97706' }}> *</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>{e.after != null ? tl(e.after) : '—'}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: e.pct == null ? '#a8a29e' : e.pct >= 0 ? '#16a34a' : '#dc2626' }}>
                    {e.pct == null ? '—' : `${e.pct >= 0 ? '+' : ''}${e.pct}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 8 }}>
        {rows.some((e) => e.kismi && e.before != null) && (
          <p className="sub" style={{ margin: 0, fontSize: 11.5 }}>* O kanalda yeterli geçmiş/sonrası satış verisi yok — hücre kısmi dönemin ortalamasıdır.</p>
        )}
        {eksikEslesme && (
          <p className="sub" style={{ margin: '2px 0 0', fontSize: 11.5, color: '#b45309' }}>
            ⚠ Bazı olaylarda seçilen ürünlerin bir kısmı o kanalın katalogunda bulunamadı (ör. Trendyol’a bağlanamayan web ürünü) — ölçüm yalnız eşleşen ürünleri kapsar.
          </p>
        )}
      </div>
    </>
  );
}
