import { createClient } from '../../../lib/supabase/server';
import { ACT, tl, num } from '../../../lib/ui';
import { setCogs } from '../../actions';
import ProductImages from './ProductImages';
import ProductTypos from './ProductTypos';

export const dynamic = 'force-dynamic';

const sevColor = { critical: '#dc2626', high: '#ea580c', medium: '#d97706', info: '#78716c' };
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const lbl = (d) => { const t = new Date(d); return `${t.getDate()} ${AY[t.getMonth()]}`; };

export default async function UrunDetay({ params, searchParams }) {
  const { id } = params;
  const gun = [7, 14, 30].includes(Number(searchParams?.days)) ? Number(searchParams.days) : 30;
  const supabase = createClient();

  const { data: p } = await supabase.from('products').select('*').eq('id', id).single();
  if (!p) return <p>Ürün bulunamadı. <a href="/urunler" style={{ color: '#2563eb' }}>Geri</a></p>;

  const today = new Date();
  const dates = [];
  for (let k = gun - 1; k >= 0; k--) { const d = new Date(today); d.setDate(today.getDate() - k); dates.push(d.toISOString().slice(0, 10)); }
  const { data: metrics } = await supabase
    .from('product_metrics_daily').select('date,sales_qty,revenue').eq('product_id', id).gte('date', dates[0]);
  const { data: kw } = await supabase.from('keyword_opportunities').select('*').eq('product_id', id).order('search_volume', { ascending: false });
  const { data: alerts } = await supabase.from('alerts').select('*').eq('product_id', id);
  const { data: tyrivals } = await supabase.from('trendyol_competitors').select('*').eq('product_id', id).order('rank', { ascending: true }).limit(20);
  const { data: titleSug } = await supabase.from('suggestions').select('*').eq('product_id', id).eq('type', 'title').order('created_at', { ascending: false }).limit(1).maybeSingle();

  const mByDate = {}; for (const m of metrics || []) mByDate[m.date] = m;
  const series = dates.map((d) => ({ date: d, qty: mByDate[d]?.sales_qty || 0, rev: Number(mByDate[d]?.revenue || 0) }));
  const totUnits = series.reduce((s, x) => s + x.qty, 0);
  const totRev = series.reduce((s, x) => s + x.rev, 0);

  // SVG bar chart (günlük adet)
  const W = 700, H = 170, padL = 32, padR = 12, padT = 12, padB = 26;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const maxQty = Math.max(...series.map((x) => x.qty), 1);
  const bw = chartW / series.length;

  const HIDE_ATTR = ['Menşei', 'Adres', 'İthalat', 'ithalat', 'Üretici', 'Mail', 'E-Posta', 'E-posta', 'Görsel', 'GTIN'];
  const attrs = (Array.isArray(p.attributes) ? p.attributes : []).filter((a) => !HIDE_ATTR.some((w) => (a.name || '').includes(w)));

  const chip = (n) => (
    <a href={`/urunler/${id}?days=${n}`} className="chip"
      style={n === gun ? { background: '#eff6ff', color: '#2563eb', fontWeight: 500 } : { background: '#f5f5f4', color: '#78716c' }}>
      {n} gün
    </a>
  );

  return (
    <>
      <p style={{ margin: '0 0 8px' }}><a href="/urunler" style={{ color: '#78716c', fontSize: 13 }}>← Ürünler</a></p>
      <h1 className="h1" style={{ marginBottom: 4 }}>{p.title}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>{p.category} · {p.brand}</p>

      <div className="metrics">
        <div className="mc"><p className="l">Görünürlük skoru</p><p className="v">{p.visibility_score ?? '—'}</p></div>
        <div className="mc"><p className="l">30g Satış</p><p className="v">{num(p.sales_units_30d)}</p></div>
        <div className="mc"><p className="l">30g Ciro</p><p className="v">{tl(p.sales_revenue_30d)}</p></div>
        <div className="mc"><p className="l">Fiyat · Stok</p><p className="v" style={{ fontSize: 16 }}>{tl(p.sale_price)} · {num(p.stock)}</p></div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <h2 style={{ margin: 0 }}>Satış grafiği</h2>
          <div style={{ display: 'flex', gap: 6 }}>{chip(7)}{chip(14)}{chip(30)}</div>
        </div>
        <p className="sub" style={{ margin: '0 0 8px' }}>Son {gun} gün · {num(totUnits)} adet · {tl(Math.round(totRev))}</p>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={`${p.title} günlük satış adedi`}>
          <line x1={padL} y1={padT + chartH} x2={W - padR} y2={padT + chartH} stroke="#e7e5e4" />
          <text x={padL - 6} y={padT + 8} textAnchor="end" fontSize="10" fill="#a8a29e">{maxQty}</text>
          {series.map((x, i) => {
            const bh = (x.qty / maxQty) * chartH;
            return <rect key={i} x={padL + i * bw + 1} y={padT + chartH - bh} width={Math.max(bw - 2, 1)} height={bh} fill="#2563eb" rx="1" />;
          })}
          <text x={padL} y={H - 8} fontSize="10" fill="#a8a29e">{lbl(series[0].date)}</text>
          <text x={W - padR} y={H - 8} textAnchor="end" fontSize="10" fill="#a8a29e">{lbl(series[series.length - 1].date)}</text>
        </svg>
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: '#78716c' }}>Talep takvimi:</span>
        <span className="chip" style={{ background: '#f0fdf4', color: '#16a34a' }}>Zirve: {p.season_peak || '—'}</span>
        <span className="chip" style={{ background: '#eff6ff', color: '#2563eb' }}>Dip: {p.season_low || '—'}</span>
      </div>

      {p.ty_commission_rate != null && (() => {
        const price = Number(p.sale_price) || 0;
        const commTL = price * (Number(p.ty_commission_rate) / 100);
        const cogs = p.cogs != null ? Number(p.cogs) : null;
        const cargo = p.cargo_cost != null ? Number(p.cargo_cost) : null;
        const net = cogs != null ? price - commTL - cogs - (cargo || 0) : null;
        const netPct = net != null && price ? (net / price * 100) : null;
        const highReturn = Number(p.ty_return_rate) >= 5;
        return (
          <div className="card">
            <h2>Trendyol maliyet, komisyon ve iade</h2>
            <div className="metrics" style={{ marginBottom: 10 }}>
              <div className="mc"><p className="l">Komisyon</p><p className="v">%{p.ty_commission_rate}</p></div>
              <div className="mc"><p className="l">90g satış</p><p className="v">{num(p.ty_units_90d)}</p></div>
              <div className="mc"><p className="l">İade · oran (90g)</p><p className="v" style={{ color: highReturn ? '#dc2626' : '#1c1917' }}>{p.ty_returns_90d} · %{p.ty_return_rate ?? 0}</p></div>
              <div className="mc"><p className="l">Net marj</p><p className="v" style={{ color: netPct == null ? '#a8a29e' : netPct < 20 ? '#dc2626' : '#16a34a', fontSize: netPct == null ? 14 : 22 }}>{netPct != null ? `%${netPct.toFixed(0)}` : 'maliyet gir'}</p></div>
            </div>
            {p.ty_top_complaints && <p className="sub" style={{ margin: '0 0 8px' }}><b>Şikayet sebepleri (90g):</b> {p.ty_top_complaints}</p>}
            {highReturn && <p style={{ margin: '0 0 10px', fontSize: 13, color: '#dc2626' }}>⚠ İade oranı yüksek (%{p.ty_return_rate}) — ürün kalitesi, ürün sayfası ve kargo sürecini gözden geçir.</p>}
            <form action={setCogs} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
              <input type="hidden" name="id" value={p.id} />
              <span style={{ fontSize: 13, color: '#78716c' }}>Üretim maliyeti (₺):</span>
              <input name="cogs" defaultValue={p.cogs ?? ''} placeholder="örn. 120" inputMode="decimal"
                style={{ width: 90, padding: '7px 10px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 }} />
              <span style={{ fontSize: 13, color: '#78716c' }}>Kargo (₺):</span>
              <input name="cargo" defaultValue={p.cargo_cost ?? ''} placeholder="örn. 45" inputMode="decimal"
                style={{ width: 80, padding: '7px 10px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 }} />
              <button type="submit" style={{ padding: '7px 14px', borderRadius: 7, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, cursor: 'pointer' }}>Kaydet</button>
            </form>
            {net != null && (
              <p style={{ margin: '8px 0 0', fontSize: 13 }}>Birim net kâr: <b style={{ color: net > 0 ? '#16a34a' : '#dc2626' }}>{tl(Math.round(net))}</b>
                <span style={{ color: '#a8a29e' }}> (fiyat {tl(price)} − komisyon {tl(Math.round(commTL))} − maliyet {tl(cogs)}{cargo ? ` − kargo ${tl(cargo)}` : ''})</span></p>
            )}
            <p className="sub" style={{ margin: '8px 0 0', fontSize: 11 }}>Net marj = fiyat − komisyon − üretim maliyeti − kargo. Üretim maliyeti girilince hesaplanır; kargo opsiyonel.</p>
          </div>
        );
      })()}

      <div className="card">
        <h2>Trendyol ürün bilgileri</h2>
        <table>
          <tbody>
            <tr><td style={{ color: '#78716c', width: 140 }}>Barkod</td><td>{p.barcode || '—'}</td></tr>
            <tr><td style={{ color: '#78716c' }}>Marka</td><td>{p.brand || '—'}</td></tr>
            <tr><td style={{ color: '#78716c' }}>Kategori</td><td>{p.category || '—'}</td></tr>
            <tr><td style={{ color: '#78716c' }}>Onay</td><td>{p.approved ? 'Onaylı' : 'Onaysız'}</td></tr>
            <tr><td style={{ color: '#78716c' }}>Öznitelik sayısı</td><td>{attrs.length}</td></tr>
          </tbody>
        </table>
      </div>

      <ProductTypos barcode={p.barcode} typos={p.ty_typos} correctedTitle={p.ty_corrected_title} correctedDesc={p.ty_corrected_desc} />

      <ProductImages barcode={p.barcode} title={p.title} />

      {attrs.length > 0 && (
        <div className="card">
          <h2>Öznitelikler</h2>
          <table>
            <tbody>
              {attrs.map((a, i) => (
                <tr key={i}><td style={{ color: '#78716c', width: 200 }}>{a.name}</td><td>{a.value}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {p.description && (
        <div className="card">
          <h2>Açıklama</h2>
          <p style={{ fontSize: 13, color: '#57534e', lineHeight: 1.7, margin: 0 }}>{p.description}</p>
        </div>
      )}

      {kw && kw.length > 0 && (
      <div className="card">
        <h2>Kelime fırsatları (arama hacmi)</h2>
        {(kw || []).map((k) => {
          const a = ACT[k.action] || ACT.aciklama;
          return (
            <div className="row" key={k.id}>
              <div style={{ flex: 1 }}>
                <p className="title">{k.keyword}</p>
                {k.reason && <p className="sub">{k.reason}</p>}
              </div>
              <span style={{ fontWeight: 500, fontSize: 13 }}>{num(k.search_volume)}</span>
              <span className="chip" style={{ background: a[1], color: a[2] }}>{a[0]}</span>
            </div>
          );
        })}
      </div>
      )}

      {tyrivals && tyrivals.length > 0 && (() => {
        const own = Number(p.sale_price) || 0;
        const cheaper = tyrivals.filter((c) => Number(c.price) < own).length;
        const pricier = tyrivals.filter((c) => Number(c.price) > own).length;
        const ownRank = tyrivals.findIndex((c) => c.is_own);
        const priceDrops = tyrivals.filter((c) => c.prev_price != null && Number(c.price) < Number(c.prev_price));
        const priceUps = tyrivals.filter((c) => c.prev_price != null && Number(c.price) > Number(c.prev_price));
        const titleChg = tyrivals.filter((c) => c.prev_name && c.prev_name !== c.name);
        const anyChange = priceDrops.length + priceUps.length + titleChg.length;
        return (
          <div className="card" style={{ borderColor: '#fed7aa' }}>
            <h2>🟠 Trendyol rakipleri</h2>
            <p className="sub" style={{ margin: '0 0 8px' }}>"{tyrivals[0].query}" aramasında Trendyol'daki ilk {tyrivals.length} ürün — gerçek sıralama: marka · fiyat · puan · sipariş.</p>
            {own > 0 && (
              <div style={{ background: '#fff7ed', borderRadius: 8, padding: 10, marginBottom: 10, fontSize: 13 }}>
                Senin fiyatın <b>{tl(own)}</b> · <span style={{ color: '#16a34a' }}>{cheaper} ucuz</span> · <span style={{ color: '#dc2626' }}>{pricier} pahalı</span> · {ownRank >= 0 ? <b style={{ color: '#16a34a' }}>Sen {ownRank + 1}. sıradasın</b> : <b style={{ color: '#dc2626' }}>İlk {tyrivals.length}'de yoksun</b>}
              </div>
            )}
            {anyChange > 0 && (
              <div style={{ background: '#eff6ff', borderRadius: 8, padding: 10, marginBottom: 10, fontSize: 12.5, color: '#1e40af' }}>
                🔄 Son çekime göre: {priceDrops.length} fiyat düştü, {priceUps.length} arttı, {titleChg.length} başlık değişti.
                {priceDrops.slice(0, 3).map((c) => ` · ${c.brand} ${tl(c.prev_price)}→${tl(c.price)}`).join('')}
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>#</th><th style={{ fontWeight: 400 }}>Marka / ürün</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th><th style={{ fontWeight: 400, textAlign: 'right' }}>Puan</th><th style={{ fontWeight: 400, textAlign: 'right' }}>Sipariş</th>
              </tr></thead>
              <tbody>
                {tyrivals.map((c) => (
                  <tr key={c.id} style={{ borderTop: '1px solid #f5f5f4', background: c.is_own ? '#f0fdf4' : 'transparent' }}>
                    <td style={{ padding: '6px 0', color: '#a8a29e' }}>{c.rank}</td>
                    <td>{c.url ? <a href={c.url} target="_blank" rel="noreferrer" style={{ color: '#1c1917' }}>{c.brand}</a> : <b>{c.brand}</b>}{c.is_own && <span style={{ color: '#16a34a', fontWeight: 600 }}> · SEN</span>}<span style={{ display: 'block', fontSize: 11, color: '#a8a29e' }}>{(c.name || '').slice(0, 40)}</span></td>
                    <td style={{ textAlign: 'right', fontWeight: 500, whiteSpace: 'nowrap', color: own && Number(c.price) < own ? '#16a34a' : '#1c1917' }}>
                      {tl(c.price)}
                      {c.prev_price != null && Number(c.prev_price) !== Number(c.price) && (
                        <span style={{ display: 'block', fontSize: 10, fontWeight: 400, color: Number(c.price) < Number(c.prev_price) ? '#dc2626' : '#16a34a' }}>
                          {Number(c.price) < Number(c.prev_price) ? '↓' : '↑'} {tl(Math.abs(Number(c.price) - Number(c.prev_price)))}
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{c.rating ? `${c.rating}★` : '—'}<span style={{ color: '#a8a29e', fontSize: 11 }}>{c.rating_count ? ` (${num(c.rating_count)})` : ''}</span></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#78716c' }}>{c.order_count || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}

      {tyrivals && tyrivals.length >= 3 && (() => {
        const STOP = new Set(['ve', 'için', 'ile', 'bir', 'adet', 'set', 'özel', 'etkili', 'ürün', 'yeni', 'the', 'for', 'and', 'cilt', 'ciltler', 'tipi', 'tüm', 'içeren', 'karşı']);
        const norm = (s) => (s || '').toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
        // marka kelimelerini hariç tut (rakip markaları "anahtar kelime" gibi görünmesin)
        const BRAND = new Set(['tto', 'bioxcin', 'nivea', 'bioderma', 'cerave', 'ordinary', 'loreal', 'oreal', 'paris', 'laroche', 'roche', 'posay', 'purest', 'solutions', 'yves', 'rocher', 'cream', 'calliel', 'ceel', 'maru', 'derm', 'anyong', 'mia', 'klinika', 'sinoz', 'wiwify', 'wiwif', 'skin401', 'isana', 'vichy', 'avene', 'uriage', 'noreva', 'eveline', 'garnier', 'revox', 'gabrini', 'farmasi', 'flormar', 'rosense', 'dermokil', 'mineaderm']);
        for (const r of tyrivals) for (const w of norm(r.brand)) if (w.length >= 2) BRAND.add(w);
        const freq = {};
        for (const r of tyrivals) {
          const seen = new Set();
          for (const w of norm(r.name)) {
            if (w.length < 3 || STOP.has(w) || BRAND.has(w) || /^\d+$/.test(w) || /^(ml|gr|gram|kg|lt|cc|spf|adet)$/.test(w)) continue;
            if (seen.has(w)) continue; seen.add(w);
            freq[w] = (freq[w] || 0) + 1;
          }
        }
        const ownWords = new Set(norm(p.title));
        const top = Object.entries(freq).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([w, n]) => ({ w, n, inOwn: ownWords.has(w) }));
        if (!top.length) return null;
        const missing = top.filter((t) => !t.inOwn);
        return (
          <div className="card">
            <h2>Rakip başlık kelime analizi</h2>
            <p className="sub" style={{ margin: '0 0 10px' }}>"{tyrivals[0].query}" rakip başlıklarında en sık kelimeler (kaç başlıkta geçtiği). <span style={{ color: '#16a34a' }}>Yeşil</span> = senin başlığında var, <span style={{ color: '#dc2626' }}>kırmızı</span> = yok.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {top.map((t) => (
                <span key={t.w} style={{ fontSize: 12.5, padding: '4px 10px', borderRadius: 14, background: t.inOwn ? '#f0fdf4' : '#fef2f2', color: t.inOwn ? '#16a34a' : '#dc2626', border: `1px solid ${t.inOwn ? '#bbf7d0' : '#fecaca'}` }}>
                  {t.w} <b>{t.n}</b>
                </span>
              ))}
            </div>
            {missing.length > 0 && <p className="sub" style={{ margin: '10px 0 0' }}>Başlığında olmayan güçlü kelimeler: <b>{missing.slice(0, 6).map((t) => t.w).join(', ')}</b> — başlık/açıklamada kullanmayı değerlendir.</p>}
          </div>
        );
      })()}

      {titleSug && (
        <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <h2 style={{ color: '#15803d' }}>📝 Başlık önerisi (AI)</h2>
          <p className="sub" style={{ margin: '0 0 8px', color: '#a8a29e' }}>Mevcut başlık</p>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: '#a8a29e', textDecoration: 'line-through' }}>{titleSug.current_value}</p>
          <p className="sub" style={{ margin: 0, color: '#16a34a' }}>Önerilen başlık</p>
          <p style={{ margin: '2px 0 8px', fontSize: 14.5, fontWeight: 600, color: '#1c1917' }}>{titleSug.suggested_value}</p>
          {titleSug.reason && <p style={{ margin: 0, fontSize: 12.5, color: '#15803d' }}>💡 {titleSug.reason}</p>}
          <p className="sub" style={{ margin: '8px 0 0', fontSize: 11 }}>Rakip başlık kelime analizinden + yazım kontrolünden üretildi. Onaylı uygulama kapalı; sen Trendyol panelinden uygularsın.</p>
        </div>
      )}

      {alerts && alerts.length > 0 && (
        <div className="card">
          <h2>Uyarılar</h2>
          {alerts.map((al) => (
            <div className="row" key={al.id}>
              <span className="dot" style={{ background: sevColor[al.severity] || '#78716c' }} />
              <div style={{ flex: 1 }}>
                <p className="title">{al.title}</p>
                <p className="sub">{al.detail}</p>
              </div>
              <span className="chip">{al.type}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
