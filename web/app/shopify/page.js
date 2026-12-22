import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const PERIODS = { hafta: 'Son 1 hafta', ay: 'Son 1 ay', yil: 'Son 1 yıl' };

export default async function Shopify({ searchParams }) {
  const period = ['hafta', 'ay', 'yil'].includes(searchParams?.period) ? searchParams.period : 'yil';
  const lbl = (d) => { const t = new Date(d); return period === 'yil' ? `${AY[t.getMonth()]} ${String(t.getFullYear()).slice(2)}` : `${t.getDate()} ${AY[t.getMonth()]}`; };

  const supabase = createClient();
  const { data: shop } = await supabase.from('shopify_shop').select('domain,currency').single();
  const { data: sum } = await supabase.from('shopify_summary').select('*').eq('period', period).single();
  const { data: daily } = await supabase.from('shopify_daily').select('date,total_sales').eq('period', period).order('date', { ascending: true });
  const { data: prods } = await supabase.from('shopify_products').select('*').eq('period', period).order('rank', { ascending: true });
  const { data: ev } = await supabase.from('evaluations').select('body').eq('section', 'shopify').single();

  if (!sum) return (<><h1 className="h1">Shopify</h1><div className="card"><p className="sub">Shopify verisi henüz çekilmedi.</p></div></>);

  const days = daily || [];
  const W = 700, H = 230, padL = 44, padR = 14, padT = 14, padB = 28;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const maxV = Math.max(...days.map((d) => Number(d.total_sales)), 1);
  const stepX = days.length > 1 ? chartW / (days.length - 1) : chartW;
  const xOf = (i) => padL + i * stepX;
  const yOf = (v) => padT + chartH - (v / maxV) * chartH;
  const poly = days.map((d, i) => `${xOf(i).toFixed(1)},${yOf(Number(d.total_sales)).toFixed(1)}`).join(' ');
  const yTicks = 4;
  const yFmt = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.0', '')}M` : `${Math.round(v / 1000)}B`);
  const maxProd = Math.max(...(prods || []).map((p) => Number(p.gross_sales)), 1);

  const chip = (k) => (
    <a key={k} href={`/shopify?period=${k}`} className="chip"
      style={k === period ? { background: '#f0fdf4', color: '#16a34a', fontWeight: 500 } : { background: '#f5f5f4', color: '#78716c' }}>
      {PERIODS[k]}
    </a>
  );

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
        <h1 className="h1" style={{ margin: 0 }}>Shopify</h1>
        <span className="chip" style={{ background: '#f0fdf4', color: '#16a34a' }}>{shop?.domain}</span>
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>{chip('hafta')}{chip('ay')}{chip('yil')}</div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Yalnızca web mağazası (Online Store) · {shop?.currency} · {PERIODS[period].toLowerCase()} · Trendyol siparişleri hariç</p>

      <div className="metrics">
        <div className="mc"><p className="l">Sipariş</p><p className="v">{num(sum.orders)}</p></div>
        <div className="mc"><p className="l">Brüt satış</p><p className="v">{tl(sum.gross)}</p></div>
        <div className="mc"><p className="l">Net satış</p><p className="v">{tl(sum.net)}</p></div>
        <div className="mc"><p className="l">Toplam satış</p><p className="v">{tl(sum.total)}</p></div>
      </div>

      {ev?.body && (
        <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <h2 style={{ color: '#166534' }}>💡 Değerlendirme ve tavsiyeler</h2>
          <p style={{ whiteSpace: 'pre-line', fontSize: 13.5, color: '#166534', lineHeight: 1.7, margin: 0 }}>{ev.body}</p>
        </div>
      )}

      <div className="card">
        <h2>{period === 'yil' ? 'Aylık' : 'Günlük'} satış · {PERIODS[period].toLowerCase()}</h2>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Shopify satış grafiği">
          {Array.from({ length: yTicks + 1 }, (_, k) => {
            const v = (maxV / yTicks) * k; const y = yOf(v);
            return (
              <g key={k}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={k === 0 ? '#e7e5e4' : '#f3f2f1'} strokeWidth="1" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#a8a29e">{yFmt(v)}</text>
              </g>
            );
          })}
          <polyline points={poly} fill="none" stroke="#16a34a" strokeWidth="2" />
          {days.map((d, i) => {
            const step = Math.max(1, Math.ceil(days.length / (period === 'yil' ? 12 : 6)));
            if (i % step !== 0 && i !== days.length - 1) return null;
            const anchor = i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle';
            return <text key={i} x={xOf(i)} y={H - 8} textAnchor={anchor} fontSize="9.5" fill="#a8a29e">{lbl(d.date)}</text>;
          })}
        </svg>
      </div>

      <div className="card">
        <h2>En çok satan ürünler · {PERIODS[period].toLowerCase()}</h2>
        {(prods || []).slice(0, 10).map((p) => (
          <div className="row" key={p.id}>
            <span style={{ width: 20, color: '#a8a29e', fontSize: 13 }}>{p.rank}.</span>
            <div style={{ flex: 1 }}>
              <p className="title" style={{ fontWeight: 400 }}>{p.title}</p>
              <div className="ap-bar" style={{ height: 6, borderRadius: 3, background: '#f5f5f4', marginTop: 5 }}>
                <div style={{ width: `${Math.round(Number(p.gross_sales) / maxProd * 100)}%`, height: 6, borderRadius: 3, background: '#16a34a' }} />
              </div>
            </div>
            <span style={{ fontSize: 13, fontWeight: 500, width: 90, textAlign: 'right' }}>{tl(p.gross_sales)}</span>
            <span style={{ fontSize: 12, color: '#78716c', width: 70, textAlign: 'right' }}>{num(p.orders)} sip.</span>
          </div>
        ))}
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Shopify Admin API · yalnızca Online Store (Trendyol hariç). Özel tarih aralığı için canlı Shopify bağlantısı (Admin API token) gerekir — istersen kurarız.</p>
    </>
  );
}
