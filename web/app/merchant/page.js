import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const SVMAP = {
  disapproved: ['Engelliyor', '#dc2626', '#fef2f2'],
  demoted: ['Geriye atıyor', '#d97706', '#fffbeb'],
  unaffected: ['Küçük', '#0891b2', '#ecfeff'],
};

function Dest({ name, active, disapproved }) {
  const total = active + disapproved;
  return (
    <div className="row">
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span>{name}</span>
          <span><b style={{ color: '#16a34a' }}>{num(active)}</b> aktif{disapproved ? <span style={{ color: '#dc2626' }}> · {disapproved} reddedilen</span> : ''}</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: '#fee2e2', marginTop: 4 }}>
          <div style={{ width: `${total ? Math.round(active / total * 100) : 0}%`, height: 6, borderRadius: 3, background: '#16a34a' }} />
        </div>
      </div>
    </div>
  );
}

export default async function Merchant() {
  const supabase = createClient();
  const { data: ov } = await supabase.from('merchant_overview').select('*').single();
  const { data: issues } = await supabase.from('merchant_issues').select('*').order('rank', { ascending: true });

  if (!ov) return (<><h1 className="h1">Merchant Center</h1><div className="card"><p className="sub">Merchant verisi henüz çekilmedi.</p></div></>);
  const iss = issues || [];

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Merchant Center</h1>
        <span className="chip" style={{ background: '#eff6ff', color: '#2563eb' }}>ID {ov.merchant_id}</span>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Google ürün feed sağlığı · Türkiye. Ürünlerin Shopping & ücretsiz listelerde görünüyor mu?</p>

      <div className="metrics">
        <div className="mc"><p className="l">Feed ürünü</p><p className="v">{num(ov.total_products)}</p></div>
        <div className="mc"><p className="l">Shopping'de aktif</p><p className="v" style={{ color: '#16a34a' }}>{num(ov.shopping_active)}</p></div>
        <div className="mc"><p className="l">Reddedilen (Display)</p><p className="v" style={{ color: ov.display_disapproved ? '#d97706' : '#16a34a' }}>{num(ov.display_disapproved)}</p></div>
        <div className="mc"><p className="l">Site doğrulandı</p><p className="v" style={{ fontSize: 18, color: ov.website_claimed ? '#16a34a' : '#dc2626' }}>{ov.website_claimed ? 'Evet' : 'Hayır'}</p></div>
      </div>

      <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <span style={{ color: '#16a34a' }}>✓</span>
          <p style={{ margin: 0, fontSize: 14, color: '#166534' }}>Feed sağlıklı: {num(ov.shopping_active)} ürünün tamamı Türkiye'de Google Shopping'de aktif, hesap seviyesinde sorun yok ({ov.account_issues} uyarı). Aşağıdaki ürün-bazlı küçük sorunları düzeltmek görünürlüğü artırır.</p>
        </div>
      </div>

      <div className="card">
        <h2>Kanal bazında durum</h2>
        <Dest name="Shopping reklamları" active={ov.shopping_active} disapproved={ov.shopping_disapproved} />
        <Dest name="Display reklamları" active={ov.display_active} disapproved={ov.display_disapproved} />
        <Dest name="Google'da serbest listeleme" active={ov.surfaces_active} disapproved={ov.surfaces_disapproved} />
      </div>

      <div className="card">
        <h2>Düzeltilecek ürün sorunları</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Feed'deki ürünleri etkileyen uyarılar — kaç üründe görüldüğüyle.</p>
        {iss.length === 0 && <p className="sub">Sorun bulunamadı 🎉</p>}
        {iss.map((i) => {
          const [lbl, c, bg] = SVMAP[i.severity] || SVMAP.unaffected;
          return (
            <div key={i.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f5f5f4' }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap', background: bg, color: c }}>{lbl}</span>
              <span style={{ flex: 1, fontSize: 14 }}>{i.description}</span>
              <span style={{ fontSize: 13, color: '#78716c' }}>{num(i.count)} üründe</span>
            </div>
          );
        })}
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Google Content API for Shopping (Merchant {ov.merchant_id}).</p>
    </>
  );
}
