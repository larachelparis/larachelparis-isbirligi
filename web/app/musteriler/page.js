import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

// Sadakat segmenti + stratejik teklif — sipariş sayısı ve harcamadan
function segment(c) {
  const o = Number(c.orders_count), s = Number(c.total_spent);
  if (o >= 6) return { label: 'Şampiyon', c: '#7c3aed', bg: '#f5f3ff', sug: `${o} kez sipariş verdi! VIP teşekkür maili gönder + kişiye özel %15 kupon ya da yeni ürünlere erken erişim sun.` };
  if (o >= 4) return { label: 'Sadık', c: '#2563eb', bg: '#eff6ff', sug: `Sadık müşteri (${o} sipariş). Teşekkür maili + en sık aldığı kategoriye tamamlayıcı ürün önerisi.` };
  if (s >= 4000) return { label: 'Yüksek değer', c: '#16a34a', bg: '#f0fdf4', sug: `3 siparişte ${tl(s)} harcadı. Kişisel teşekkür maili + sadakat indirimiyle 4. siparişi teşvik et.` };
  return { label: 'Tekrar eden', c: '#d97706', bg: '#fffbeb', sug: `3 kez aldı. Çapraz satış maili + 4. sipariş için sınırlı süreli kupon gönder.` };
}

export default async function Musteriler() {
  const supabase = createClient();
  const { data } = await supabase.from('customers').select('*').order('orders_count', { ascending: false }).order('total_spent', { ascending: false });

  const custs = data || [];
  const totalRev = custs.reduce((s, c) => s + Number(c.total_spent), 0);
  const champions = custs.filter((c) => Number(c.orders_count) >= 6).length;
  const avgOrders = custs.length ? (custs.reduce((s, c) => s + Number(c.orders_count), 0) / custs.length) : 0;

  return (
    <>
      <h1 className="h1">Müşteri yönetimi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Shopify · tekrar eden (3+ sipariş) müşteriler ve sadakat stratejisi. Mail/indirim senin onayınla — otomatik gönderim yok.</p>

      <div className="metrics">
        <div className="mc"><p className="l">Tekrar eden müşteri</p><p className="v">{num(custs.length)}</p></div>
        <div className="mc"><p className="l">Bu grubun cirosu</p><p className="v">{tl(totalRev)}</p></div>
        <div className="mc"><p className="l">Ort. sipariş / müşteri</p><p className="v">{avgOrders.toFixed(1)}</p></div>
        <div className="mc"><p className="l">Şampiyon (6+ sipariş)</p><p className="v" style={{ color: '#7c3aed' }}>{champions}</p></div>
      </div>

      <div className="card">
        <h2>Sadık müşteriler ve önerilen aksiyon</h2>
        {custs.map((c) => {
          const seg = segment(c);
          const aov = Number(c.total_spent) / Math.max(Number(c.orders_count), 1);
          return (
            <div key={c.id} style={{ padding: '12px 0', borderBottom: '1px solid #f5f5f4' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: seg.bg, color: seg.c }}>{seg.label}</span>
                <span style={{ fontWeight: 500, fontSize: 14 }}>{c.name}</span>
                <span style={{ fontSize: 12, color: '#a8a29e' }}>{c.email || c.phone || '—'}</span>
                <span style={{ marginLeft: 'auto', fontSize: 13, color: '#57534e' }}>
                  <b>{c.orders_count}</b> sipariş · <b>{tl(c.total_spent)}</b> · ort. {tl(Math.round(aov))}
                </span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#57534e', display: 'flex', gap: 6 }}>
                <span style={{ color: seg.c }}>→</span> {seg.sug}
              </p>
            </div>
          );
        })}
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Shopify Admin API (mineaderm.com). E-posta gönderimi modülü (onaylı) sonraki adım.</p>
    </>
  );
}
