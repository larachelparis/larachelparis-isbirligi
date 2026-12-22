import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dfmt = (s) => { const d = new Date(s + 'T00:00:00'); return `${d.getDate()} ${AY[d.getMonth()]}`; };
// İlk ~20 organik sonuç taranır; position null = bu derinlikte yokuz (grafikte 25 çizilir)
const YOK = 25;

const RENK = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#be185d', '#65a30d'];

export default async function Pozisyon() {
  const supabase = createClient();
  const { data } = await supabase.from('serp_positions')
    .select('keyword,date,position,url,top').order('date', { ascending: true }).limit(5000);
  const rows = data || [];

  if (!rows.length) {
    return (<>
      <h1 className="h1">Pozisyon Takibi</h1>
      <div className="card"><p className="sub" style={{ margin: 0 }}>Henüz ölçüm yok — haftalık senkron (sync_serp.py) ilk çalışmasında dolar.</p></div>
    </>);
  }

  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const kws = [...new Set(rows.map((r) => r.keyword))].sort();
  const seri = {};
  for (const k of kws) seri[k] = dates.map((d) => rows.find((r) => r.keyword === k && r.date === d) || null);

  // Son durum + değişim
  const ozet = kws.map((k, i) => {
    const pts = seri[k].filter(Boolean);
    const son = pts[pts.length - 1], onceki = pts.length > 1 ? pts[pts.length - 2] : null;
    const p = son?.position ?? null, po = onceki?.position ?? null;
    const kazanan = (son?.top || [])[0];
    return { k, renk: RENK[i % RENK.length], p, po,
      chg: p != null && po != null ? po - p : null,     // pozitif = yükseldik
      url: son?.url, kazanan, olcum: pts.length };
  }).sort((a, b) => (a.p ?? 99) - (b.p ?? 99));

  const ilk10 = ozet.filter((o) => o.p != null && o.p <= 10).length;
  const ilk20 = ozet.filter((o) => o.p != null).length;

  // Grafik (Y ters: 1 üstte)
  const W = 720, H = 280, padL = 34, padR = 12, padT = 12, padB = 26;
  const cw = W - padL - padR, ch = H - padT - padB;
  const xOf = (i) => padL + (dates.length > 1 ? (i * cw) / (dates.length - 1) : cw / 2);
  const yOf = (p) => padT + ((Math.min(p ?? YOK, YOK) - 1) / (YOK - 1)) * ch;

  return (
    <>
      <h1 className="h1">Pozisyon Takibi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Takip edilen {kws.length} kelimede mineaderm.com'un Google TR organik sırası — haftalık ölçüm (DataForSEO).
        İlk ~20 sonuç taranır; çizgi {YOK}'te düzleşiyorsa o hafta bu derinlikte yokuz demektir.
        Kelime listesi <code style={{ background: '#f5f5f4', padding: '1px 5px', borderRadius: 4 }}>sync_serp.py</code> içinde — eklemek istediğini söylemen yeterli.
      </p>

      <div className="metrics">
        <div className="mc"><p className="l">Takip edilen kelime</p><p className="v">{num(kws.length)}</p></div>
        <div className="mc"><p className="l">İlk 10'da</p><p className="v" style={{ color: ilk10 ? '#16a34a' : '#dc2626' }}>{num(ilk10)}</p></div>
        <div className="mc"><p className="l">İlk 20'de</p><p className="v" style={{ color: ilk20 ? '#d97706' : '#dc2626' }}>{num(ilk20)}</p></div>
        <div className="mc"><p className="l">Ölçüm haftası</p><p className="v">{num(dates.length)}</p></div>
      </div>

      <div className="card">
        <h2>Sıralama seyri</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Yukarı = daha iyi (1. sıra en üstte). Her nokta bir haftalık ölçüm.</p>
        <div style={{ overflowX: 'auto' }}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: 560, display: 'block' }}>
            {[1, 5, 10, 20].map((p) => (
              <g key={p}>
                <line x1={padL} x2={W - padR} y1={yOf(p)} y2={yOf(p)} stroke={p === 10 ? '#e7e5e4' : '#f5f5f4'} strokeDasharray={p === 10 ? '4 3' : undefined} />
                <text x={padL - 6} y={yOf(p) + 4} textAnchor="end" fontSize="10" fill="#a8a29e">{p}.</text>
              </g>
            ))}
            {dates.map((d, i) => (
              (dates.length <= 8 || i % Math.ceil(dates.length / 8) === 0) &&
              <text key={d} x={xOf(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#a8a29e">{dfmt(d)}</text>
            ))}
            {ozet.map((o) => {
              const pts = seri[o.k].map((r, i) => (r ? `${xOf(i)},${yOf(r.position)}` : null)).filter(Boolean);
              return (
                <g key={o.k}>
                  {pts.length > 1 && <polyline points={pts.join(' ')} fill="none" stroke={o.renk} strokeWidth="2" />}
                  {seri[o.k].map((r, i) => r && (
                    <circle key={i} cx={xOf(i)} cy={yOf(r.position)} r="3.5" fill={o.renk}>
                      <title>{o.k} · {dfmt(r.date)} · {r.position ? `${r.position}. sıra` : 'ilk 20 dışı'}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
          {ozet.map((o) => (
            <span key={o.k} style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: o.renk, display: 'inline-block' }} />{o.k}
            </span>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Son durum</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kelime</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıramız</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Değişim</th>
              <th style={{ fontWeight: 400 }}>Sıralanan sayfamız</th>
              <th style={{ fontWeight: 400 }}>1. sıradaki</th>
            </tr></thead>
            <tbody>
              {ozet.map((o) => (
                <tr key={o.k} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', fontWeight: 500 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: o.renk, display: 'inline-block', marginRight: 7 }} />{o.k}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: o.p == null ? '#dc2626' : o.p <= 10 ? '#16a34a' : '#d97706' }}>
                    {o.p != null ? `${o.p}.` : 'ilk 20 dışı'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {o.chg == null || o.chg === 0
                      ? <span style={{ color: '#d6d3d1' }}>{o.olcum < 2 ? 'ilk ölçüm' : '—'}</span>
                      : <span style={{ color: o.chg > 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }}>{o.chg > 0 ? `▲ +${o.chg}` : `▼ ${o.chg}`}</span>}
                  </td>
                  <td style={{ fontSize: 12, color: '#78716c', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {o.url ? o.url.replace('https://mineaderm.com', '') : '—'}
                  </td>
                  <td style={{ fontSize: 12, color: '#78716c' }}>{o.kazanan?.d || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Veri haftalık senkronla birikir (sync_serp.py, DataForSEO Google TR). GSC'deki ortalama pozisyondan farklıdır: burası belirli bir andaki gerçek SERP sırasıdır. Salt-okunur.</p>
    </>
  );
}
