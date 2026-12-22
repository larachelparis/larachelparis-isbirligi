import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function Komisyon() {
  const supabase = createClient();
  const { data: rows } = await supabase
    .from('commission_audit').select('*, orders(order_number)').order('discrepancy', { ascending: false });
  const { data: st } = await supabase.from('settlement_summary').select('*').maybeSingle();
  const { data: cprods } = await supabase
    .from('products')
    .select('id,title,ty_commission_rate,ty_actual_commission_rate,ty_commission_sales_count,sales_revenue_365d')
    .not('ty_actual_commission_rate', 'is', null)
    .order('ty_actual_commission_rate', { ascending: false });

  const overP = (cprods || [])
    .filter((p) => p.ty_commission_rate != null && Number(p.ty_actual_commission_rate) - Number(p.ty_commission_rate) >= 1)
    .map((p) => ({ ...p, gap: Number(p.ty_actual_commission_rate) - Number(p.ty_commission_rate), loss: (Number(p.ty_actual_commission_rate) - Number(p.ty_commission_rate)) / 100 * Number(p.sales_revenue_365d || 0) }))
    .sort((a, b) => b.loss - a.loss);
  const yearLoss = overP.reduce((s, p) => s + p.loss, 0);

  const fazla = (rows || []).filter((r) => r.status === 'overcharge');
  const toplam = fazla.reduce((s, r) => s + Number(r.discrepancy || 0), 0);

  return (
    <>
      <h1 className="h1">Komisyon Denetimi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Para İadesi Dedektörü — beklenen komisyonla gerçek kesintiyi karşılaştırır.</p>

      {st && (() => {
        const g = Number(st.gross) || 1;
        const pct = (v) => Math.round(Math.abs(Number(v)) / g * 100);
        const lines = [
          ['Brüt satış', Number(st.gross), '#1c1917', false],
          ['− Komisyon', -Number(st.commission), '#dc2626', true],
          ['− Kupon', -Number(st.coupon), '#dc2626', true],
          ['− İndirim / kampanya', -Number(st.discount), '#dc2626', true],
          ['− İade', -Number(st.returns), '#dc2626', true],
        ];
        return (
          <div className="card">
            <h2>Trendyol gerçek kâr · son {st.period_days} gün (settlement)</h2>
            <p className="sub" style={{ margin: '0 0 10px' }}>Trendyol'un ödediği GERÇEK tutar — komisyon, kupon ve indirim/kampanya kesintilerinden sonra eline geçen.</p>
            {lines.map(([label, val, c, showPct]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 14, borderBottom: '1px solid #f5f5f4' }}>
                <span style={{ color: '#57534e' }}>{label} {showPct && <span style={{ fontSize: 11, color: '#a8a29e' }}>(%{pct(val)})</span>}</span>
                <b style={{ color: c }}>{tl(val)}</b>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontSize: 15 }}>
              <span style={{ fontWeight: 600 }}>= Net (eline geçen)</span>
              <b style={{ color: '#16a34a', fontSize: 18 }}>{tl(st.net)}</b>
            </div>
            <p className="sub" style={{ margin: '8px 0 0' }}>Brütün <b>%{Math.round(Number(st.net) / g * 100)}</b>'i sana kalıyor. Komisyondan sonra en büyük kesinti <b>indirim/kampanya (%{pct(st.discount)})</b> — kampanya/kupon stratejini buna göre değerlendir.</p>
          </div>
        );
      })()}

      <div className="card" style={overP.length ? { background: '#fef2f2', borderColor: '#fecaca' } : {}}>
        <h2 style={{ color: overP.length ? '#dc2626' : '#16a34a' }}>
          {overP.length ? `⚠ Komisyon fazlası: ${overP.length} üründe Trendyol beklenenden fazla kesiyor` : '✓ Komisyon oranları doğru'}
        </h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          Son 90 gün gerçek settlement verisi: her ürünün <b>gerçek efektif komisyonu</b> (kesilen komisyon ÷ brüt satış) ile beklenen kategori oranı karşılaştırılır.
          {overP.length > 0 && <> Bu farklar yıllık ciroya yansıtıldığında <b style={{ color: '#dc2626' }}>~{tl(Math.round(yearLoss))} fazla komisyon</b> demek — Trendyol'a itiraz/kontrol için liste.</>}
        </p>
        {overP.length > 0 && (
          <table>
            <thead>
              <tr><th>Ürün</th><th className="right">Beklenen</th><th className="right">Gerçek</th><th className="right">Fark</th><th className="right">Satış (90g)</th><th className="right">Yıllık tahmini fazla</th></tr>
            </thead>
            <tbody>
              {overP.map((p) => (
                <tr key={p.id}>
                  <td><a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{p.title.split('/')[0].trim().slice(0, 36)}</a></td>
                  <td className="right">%{Number(p.ty_commission_rate).toFixed(1)}</td>
                  <td className="right" style={{ color: '#dc2626', fontWeight: 600 }}>%{Number(p.ty_actual_commission_rate).toFixed(1)}</td>
                  <td className="right" style={{ color: '#dc2626' }}>+{p.gap.toFixed(1)}p</td>
                  <td className="right" style={{ color: '#78716c' }}>{p.ty_commission_sales_count ?? '—'}</td>
                  <td className="right" style={{ fontWeight: 600 }}>{p.loss > 0 ? tl(Math.round(p.loss)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {fazla.length > 0 && (
        <div className="card danger" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="dot" style={{ background: '#dc2626' }} />
          <span style={{ fontWeight: 500, color: '#dc2626' }}>
            {fazla.length} fazla kesinti tespit edildi · toplam {tl(toplam)}
          </span>
        </div>
      )}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Sipariş</th><th className="right">Beklenen</th>
              <th className="right">Gerçek</th><th className="right">Fark</th><th className="right">Durum</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr key={r.id}>
                <td>{r.orders?.order_number}</td>
                <td className="right">%{r.expected_rate} · {tl(r.expected_amount)}</td>
                <td className="right">%{r.actual_rate} · {tl(r.actual_amount)}</td>
                <td className="right" style={{ color: r.discrepancy > 0 ? '#dc2626' : '#78716c' }}>
                  {r.discrepancy > 0 ? tl(r.discrepancy) : '—'}
                </td>
                <td className="right">
                  <span className="chip" style={r.status === 'overcharge'
                    ? { background: '#fef2f2', color: '#dc2626' }
                    : { background: '#f0fdf4', color: '#16a34a' }}>
                    {r.status === 'overcharge' ? 'Fazla' : 'Doğru'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
