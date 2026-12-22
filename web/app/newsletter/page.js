import { createClient } from '../../lib/supabase/server';
import UploadCustomers from './UploadCustomers';

export const dynamic = 'force-dynamic';

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR'));
const dfmt = (d) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
const rel = (gun) => (gun === 0 ? 'bugün' : gun === 1 ? 'dün' : `${gun} gün önce`);

export default async function Newsletter() {
  const supabase = createClient();
  const { data: camps } = await supabase.from('newsletter_campaigns').select('*').order('started_at', { ascending: false });
  const { data: metas } = await supabase.from('app_meta').select('key,value')
    .in('key', ['newsletter_exact_subscribers', 'newsletter_phone_subscribers', 'newsletter_total_customers', 'newsletter_csv_at', 'newsletter_synced_at']);
  const m = Object.fromEntries((metas || []).map((x) => [x.key, x.value]));

  const list = camps || [];
  const dates = list.map((c) => new Date(c.started_at)).filter((d) => !isNaN(d));
  const last = dates[0] || null;
  const days = last ? Math.floor((Date.now() - last.getTime()) / 86400000) : null;
  const ESIK = 14; // gün — bu süreyi geçince sessizlik ikazı
  const stale = days != null && days >= ESIK;

  // ortalama gönderim aralığı (son 8 bülten)
  let cadence = null;
  if (dates.length >= 3) {
    const recent = dates.slice(0, 8);
    let tot = 0;
    for (let i = 0; i < recent.length - 1; i++) tot += (recent[i] - recent[i + 1]) / 86400000;
    cadence = Math.round(tot / (recent.length - 1));
  }
  // bu yıl kaç gönderim
  const buYil = new Date().getFullYear();
  const yilAdet = dates.filter((d) => d.getFullYear() === buYil).length;

  const exactSub = m.newsletter_exact_subscribers ? Number(m.newsletter_exact_subscribers) : null;
  const phoneSub = m.newsletter_phone_subscribers ? Number(m.newsletter_phone_subscribers) : null;
  const totalCust = m.newsletter_total_customers ? Number(m.newsletter_total_customers) : null;
  const csvAt = m.newsletter_csv_at ? new Date(m.newsletter_csv_at) : null;
  const phonePct = exactSub && phoneSub ? Math.round((phoneSub / exactSub) * 100) : null;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Newsletter (Shopify Email)</h1>
        <div style={{ marginLeft: 'auto' }}><UploadCustomers /></div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>
        Shopify Email e-posta pazarlaması: abone tabanı, gönderim takvimi ve sessizlik ikazı. Açılma/tıklama oranı Shopify API'de yok — yalnızca Shopify Email panelinde görünür.
      </p>

      {stale && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca', padding: '11px 16px' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#b91c1c' }}>
            🔕 <b>{days} gündür bülten gönderilmedi.</b> Tempon ~{cadence || 14} günde bir — listene tekrar dokunmanın zamanı. Aboneler soğumadan bir kampanya/bülten planla.
          </p>
        </div>
      )}

      <div className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="mc">
          <p className="l">E-posta abonesi</p>
          <p className="v">{exactSub != null ? fmt(exactSub) : '10.000+'}</p>
        </div>
        <div className="mc">
          <p className="l">Telefon numaralı abone</p>
          <p className="v" style={{ color: phoneSub != null ? '#16a34a' : '#a8a29e' }}>
            {phoneSub != null ? fmt(phoneSub) : 'CSV ile'}
            {phonePct != null && <span style={{ fontSize: 13, color: '#78716c', fontWeight: 400 }}> · %{phonePct}</span>}
          </p>
        </div>
        <div className="mc">
          <p className="l">Son gönderim</p>
          <p className="v" style={{ color: stale ? '#dc2626' : '#16a34a' }}>{days != null ? rel(days) : '—'}</p>
        </div>
      </div>

      {exactSub == null && (
        <div className="card" style={{ background: '#eff6ff', borderColor: '#bfdbfe', padding: '12px 16px' }}>
          <p style={{ margin: 0, fontSize: 13, color: '#1d4ed8' }}>
            ℹ️ Shopify API abone sayısını 10.000'de sınırlıyor (kesin kırılım vermez). <b>Kesin e-posta abonesi + telefon numaralı abone</b> sayısını görmek için Shopify → Müşteriler → <b>Dışa aktar</b> ile indirdiğin CSV'yi sağ üstten yükle.
          </p>
        </div>
      )}

      <div className="card">
        <h2>Gönderim takvimi · {list.length} bülten</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          {yilAdet ? `${buYil} yılında ${yilAdet} bülten` : 'Bu yıl bülten yok'}{cadence ? ` · ortalama ${cadence} günde bir` : ''}. En yeni üstte.
        </p>
        {dates.length === 0 && <p className="sub">Henüz gönderim verisi yok.</p>}
        {dates.map((d, i) => {
          const gun = Math.floor((Date.now() - d.getTime()) / 86400000);
          const gap = i < dates.length - 1 ? Math.round((d - dates[i + 1]) / 86400000) : null;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i === 0 ? 'none' : '1px solid #f5f5f4' }}>
              <span style={{ width: 7, height: 7, borderRadius: 4, background: i === 0 && stale ? '#dc2626' : '#3a6885', flexShrink: 0 }} />
              <span style={{ fontSize: 13.5, fontWeight: 500, minWidth: 92 }}>{dfmt(d)}</span>
              <span style={{ fontSize: 12.5, color: '#a8a29e' }}>{rel(gun)}</span>
              {gap != null && <span style={{ marginLeft: 'auto', fontSize: 12, color: '#78716c' }}>önceki bültenden {gap} gün sonra</span>}
            </div>
          );
        })}
      </div>

      <p className="sub" style={{ marginTop: 4 }}>
        Gönderim takvimi Shopify pazarlama olaylarından gelir{m.newsletter_synced_at ? ` (son güncelleme ${dfmt(new Date(m.newsletter_synced_at))})` : ''}.
        {csvAt ? ` Abone sayıları ${dfmt(csvAt)} tarihli CSV'den.` : ''}
      </p>
    </>
  );
}
