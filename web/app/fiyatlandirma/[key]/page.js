import { createClient } from '../../../lib/supabase/server';
import { tl, num } from '../../../lib/ui';
import { ChannelLogo } from '../ChannelLogo';

export const dynamic = 'force-dynamic';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// Çizgi renkleri: Trendyol ve HB'nin ikisi de turuncu olduğu için çizgide ayrışsın diye
// HB maviye alındı (kimlik logo + gösterge ile verilir). Renk körlüğü ayrımı doğrulandı.
const SER = [
  { k: 'web', ad: 'Web Sitesi', c: '#16a34a', logo: 'web' },
  { k: 'trendyol', ad: 'Trendyol', c: '#f97316', logo: 'trendyol' },
  { k: 'hepsiburada', ad: 'Hepsiburada', c: '#2563eb', logo: 'hb' },
];
const dfmt = (s) => { const d = new Date(s); return `${d.getDate()} ${AY[d.getMonth()]}`; };

export default async function FiyatGecmisi({ params }) {
  const key = decodeURIComponent(params.key);
  const supabase = createClient();
  const { data } = await supabase.from('channel_prices_daily').select('*')
    .eq('product_key', key).order('date', { ascending: true });
  const rows = data || [];

  if (!rows.length) {
    return (<>
      <h1 className="h1">Fiyat geçmişi</h1>
      <div className="card"><p className="sub" style={{ margin: 0 }}>Bu ürün için henüz fiyat kaydı yok. Günlük senkron her gün bir anlık görüntü ekler.</p></div>
      <p><a href="/fiyatlandirma" style={{ color: '#2563eb', fontSize: 13 }}>← Fiyatlandırma</a></p>
    </>);
  }

  const title = rows.find((r) => r.title)?.title || key;
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const byCh = {};
  for (const s of SER) byCh[s.k] = dates.map((d) => rows.find((r) => r.channel === s.k && r.date === d)?.price ?? null);
  const active = SER.filter((s) => byCh[s.k].some((v) => v != null));

  const vals = rows.map((r) => Number(r.price)).filter((v) => v > 0);
  const maxV = Math.max(...vals, 1), minV = Math.min(...vals);
  const pad = (maxV - minV) * 0.15 || maxV * 0.1;
  const hi = maxV + pad, lo = Math.max(0, minV - pad);

  const W = 720, H = 260, padL = 52, padR = 16, padT = 14, padB = 30;
  const cw = W - padL - padR, ch = H - padT - padB;
  const xOf = (i) => padL + (dates.length > 1 ? (i * cw) / (dates.length - 1) : cw / 2);
  const yOf = (v) => padT + ch - ((v - lo) / (hi - lo || 1)) * ch;

  // Son fiyatlar + değişim
  const last = {}, prev = {};
  for (const s of SER) {
    const pts = byCh[s.k].map((v, i) => [i, v]).filter(([, v]) => v != null);
    if (pts.length) { last[s.k] = pts[pts.length - 1][1]; if (pts.length > 1) prev[s.k] = pts[pts.length - 2][1]; }
  }
  const tick = (n) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) / n) * i);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0, fontSize: 20 }}>{(title || '').split('/')[0].trim().slice(0, 60)}</h1>
        <span className="chip" style={{ background: '#f5f5f4', color: '#78716c' }}>#{key}</span>
        <a href="/fiyatlandirma" style={{ marginLeft: 'auto', color: '#2563eb', fontSize: 13 }}>← Fiyatlandırma</a>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Üç kanalda <b>görünen satış fiyatının</b> günlük seyri. Kayıt her gün otomatik alınır — geçmiş {dates.length === 1 ? 'bugün başladı, her gün birikecek' : `${dates.length} gündür birikiyor`}.</p>

      <div className="metrics">
        {SER.map((s) => {
          const v = last[s.k], p = prev[s.k];
          const chg = v != null && p != null ? v - p : null;
          return (
            <div className="mc" key={s.k}>
              <p className="l" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><ChannelLogo ch={s.logo} size={14} />{s.ad}</p>
              <p className="v" style={{ color: s.c }}>{v != null ? tl(v) : '—'}</p>
              {chg != null && chg !== 0 && (
                <p style={{ margin: 0, fontSize: 11.5, color: chg > 0 ? '#dc2626' : '#16a34a' }}>
                  {chg > 0 ? '▲' : '▼'} {tl(Math.abs(chg))} (dünden)
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Fiyat seyri</h2>
          {active.map((s) => (
            <span key={s.k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#57534e' }}>
              <span style={{ width: 14, height: 3, borderRadius: 2, background: s.c }} />{s.ad}
            </span>
          ))}
        </div>
        {dates.length === 1 ? (
          <p className="sub" style={{ margin: 0 }}>Tek günlük kayıt var — çizgi grafiği yarınki senkrondan sonra oluşur. Bugünkü fiyatlar yukarıdaki kartlarda.</p>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
            {tick(4).map((v, i) => (
              <g key={i}>
                <line x1={padL} x2={W - padR} y1={yOf(v)} y2={yOf(v)} stroke="#f5f5f4" strokeWidth="1" />
                <text x={padL - 8} y={yOf(v) + 3.5} textAnchor="end" fontSize="10" fill="#a8a29e">{Math.round(v)}₺</text>
              </g>
            ))}
            {dates.map((d, i) => (
              (dates.length <= 10 || i % Math.ceil(dates.length / 8) === 0) &&
              <text key={d} x={xOf(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#a8a29e">{dfmt(d)}</text>
            ))}
            {active.map((s) => {
              const pts = byCh[s.k].map((v, i) => (v == null ? null : `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`)).filter(Boolean);
              return (
                <g key={s.k}>
                  <polyline points={pts.join(' ')} fill="none" stroke={s.c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  {byCh[s.k].map((v, i) => v == null ? null : (
                    <circle key={i} cx={xOf(i)} cy={yOf(v)} r="3.5" fill="#fff" stroke={s.c} strokeWidth="2">
                      <title>{`${SER.find((x) => x.k === s.k).ad} · ${dfmt(dates[i])} · ${Math.round(v)}₺`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      <div className="card">
        <h2>Günlük kayıt</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 460 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Tarih</th>
              {SER.map((s) => <th key={s.k} style={{ fontWeight: 400, textAlign: 'right' }}>{s.ad}</th>)}
            </tr></thead>
            <tbody>
              {[...dates].reverse().map((d) => (
                <tr key={d} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>{dfmt(d)}</td>
                  {SER.map((s) => {
                    const r = rows.find((x) => x.channel === s.k && x.date === d);
                    return (
                      <td key={s.k} style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {r?.price != null ? <>
                          <b style={{ color: s.c }}>{tl(r.price)}</b>
                          {r.buybox_lost && <span style={{ fontSize: 10, color: '#dc2626', marginLeft: 5 }}>rakip</span>}
                          <span style={{ fontSize: 11, color: '#a8a29e', marginLeft: 6 }}>{r.stock != null ? `${num(r.stock)} ad.` : ''}</span>
                        </> : <span style={{ color: '#d6d3d1' }}>—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
