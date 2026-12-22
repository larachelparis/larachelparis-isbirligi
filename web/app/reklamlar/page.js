import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';
import MonthlyChart from './MonthlyChart';

export const dynamic = 'force-dynamic';

const PLAT = {
  google: { ad: 'Google Ads', c: '#4285f4' },
  meta: { ad: 'Meta (Instagram/Facebook)', c: '#0866ff' },
  tiktok: { ad: 'TikTok Ads', c: '#111' },
};

function roasColor(r) {
  r = Number(r);
  if (r >= 2) return ['#16a34a', '#f0fdf4'];
  if (r >= 1) return ['#d97706', '#fffbeb'];
  return ['#dc2626', '#fef2f2'];
}

// Otomatik tavsiyeler — harcama/ROAS kurallarından
function buildRecs(camps) {
  const recs = [];
  for (const c of camps) {
    const spend = Number(c.spend), roas = Number(c.roas), conv = Number(c.conversions);
    if (c.status === 'PAUSED' || c.status === 'DISABLE') continue;
    if (spend >= 1000 && conv === 0) {
      recs.push({ sev: 'critical', t: `${PLAT[c.platform]?.ad} · "${c.name}"`, d: `${tl(spend)} harcandı, 0 dönüşüm. Dönüşüm takibini kontrol et veya durdur.` });
    } else if (spend >= 2000 && roas < 0.4) {
      recs.push({ sev: 'critical', t: `${PLAT[c.platform]?.ad} · "${c.name}"`, d: `${tl(spend)} harcama, ROAS ${roas}x — bütçe yakıyor. Durdurmayı/yeniden kurmayı değerlendir.` });
    } else if (spend >= 2000 && roas < 1) {
      recs.push({ sev: 'warning', t: `${PLAT[c.platform]?.ad} · "${c.name}"`, d: `ROAS ${roas}x (1x altı, zarar). Hedefleme/kreatif gözden geçir.` });
    }
  }
  return recs.sort((a, b) => (a.sev === 'critical' ? -1 : 1) - (b.sev === 'critical' ? -1 : 1));
}

const PERIODS = { ay: { db: '30d', ad: 'Son 30 gün' }, yil: { db: '365d', ad: 'Son 1 yıl' } };

export default async function Reklamlar({ searchParams }) {
  const period = searchParams?.period === 'yil' ? 'yil' : 'ay';
  const db = PERIODS[period].db;

  const supabase = createClient();
  const { data: accounts } = await supabase.from('ad_accounts').select('*').eq('period', db).order('spend_30d', { ascending: false });
  const { data: campaigns } = await supabase.from('ad_campaigns').select('*').eq('period', db).order('spend', { ascending: false });
  const { data: monthly } = await supabase.from('ad_monthly').select('platform,month,spend,conversions,impressions,clicks').order('month', { ascending: true });

  const accs = accounts || [];
  const camps = campaigns || [];
  const totalSpend = accs.reduce((s, a) => s + Number(a.spend_30d), 0);
  const totalVal = accs.reduce((s, a) => s + Number(a.conv_value_30d), 0);
  const blendedRoas = totalSpend > 0 ? totalVal / totalSpend : 0;
  // Tavsiye eşikleri 30 günlük harcamaya göre ayarlı — yıllık görünümde üretme
  const recs = period === 'ay' ? buildRecs(camps) : [];

  const chip = (k) => (
    <a key={k} href={k === 'ay' ? '/reklamlar' : `/reklamlar?period=${k}`} className="chip"
      style={k === period ? { background: '#f0fdf4', color: '#16a34a', fontWeight: 500 } : { background: '#f5f5f4', color: '#78716c' }}>
      {PERIODS[k].ad}
    </a>
  );

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
        <h1 className="h1" style={{ margin: 0 }}>Reklamlar</h1>
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>{chip('ay')}{chip('yil')}</div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Google + Meta + TikTok · {PERIODS[period].ad.toLowerCase()} · canlı (Adspirer). Yazma yok, salt-okunur.</p>

      {accs.length === 0 && (
        <div className="card"><p className="sub" style={{ margin: 0 }}>Bu dönem için veri henüz çekilmedi. Yıllık veri haftalık senkronla dolar (sync_ads.py yil).</p></div>
      )}

      <div className="metrics">
        <div className="mc"><p className="l">Toplam reklam harcaması</p><p className="v">{tl(totalSpend)}</p></div>
        <div className="mc"><p className="l">Dönüşüm değeri</p><p className="v">{tl(totalVal)}</p></div>
        <div className="mc"><p className="l">Birleşik ROAS</p><p className="v" style={{ color: roasColor(blendedRoas)[0] }}>{blendedRoas.toFixed(2)}x</p></div>
        <div className="mc"><p className="l">Açık tavsiye</p><p className="v" style={{ color: recs.length ? '#dc2626' : '#16a34a' }}>{recs.length}</p></div>
      </div>

      <MonthlyChart rows={monthly} />

      {recs.length > 0 && (
        <div className="card">
          <h2>Acil — reklam tavsiyeleri</h2>
          {recs.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: i < recs.length - 1 ? '1px solid #f5f5f4' : 'none' }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap', background: r.sev === 'critical' ? '#fef2f2' : '#fffbeb', color: r.sev === 'critical' ? '#dc2626' : '#d97706' }}>
                {r.sev === 'critical' ? 'Kritik' : 'Uyarı'}
              </span>
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{r.t}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{r.d}</p>
              </div>
            </div>
          ))}
          <p className="sub" style={{ margin: '10px 0 0' }}>Tavsiyeler veriden otomatik üretildi. Hiçbir kampanya değiştirilmedi — uygulama senin onayınla.</p>
        </div>
      )}

      {accs.map((a) => {
        const plat = PLAT[a.platform] || { ad: a.platform, c: '#888' };
        const platCamps = camps.filter((c) => c.platform === a.platform);
        const [rc] = roasColor(a.roas_30d);
        return (
          <div className="card" key={a.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: plat.c }} />
              <h2 style={{ margin: 0 }}>{plat.ad}</h2>
            </div>
            <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginBottom: 12 }}>
              <div><p className="sub" style={{ margin: 0 }}>Harcama</p><p style={{ margin: 0, fontWeight: 600 }}>{tl(a.spend_30d)}</p></div>
              <div><p className="sub" style={{ margin: 0 }}>ROAS</p><p style={{ margin: 0, fontWeight: 600, color: rc }}>{Number(a.roas_30d).toFixed(2)}x</p></div>
              <div><p className="sub" style={{ margin: 0 }}>Dönüşüm</p><p style={{ margin: 0, fontWeight: 600 }}>{num(a.conversions_30d)}</p></div>
              <div><p className="sub" style={{ margin: 0 }}>Tıklama</p><p style={{ margin: 0, fontWeight: 600 }}>{num(a.clicks_30d)}</p></div>
              <div><p className="sub" style={{ margin: 0 }}>CTR</p><p style={{ margin: 0, fontWeight: 600 }}>{Number(a.ctr_30d).toFixed(2)}%</p></div>
            </div>
            {platCamps.length > 0 && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                    <th style={{ fontWeight: 400, padding: '4px 0' }}>Kampanya</th>
                    <th style={{ fontWeight: 400, textAlign: 'right' }}>Harcama</th>
                    <th style={{ fontWeight: 400, textAlign: 'right' }}>ROAS</th>
                    <th style={{ fontWeight: 400, textAlign: 'right' }}>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {platCamps.map((c) => {
                    const [cc, cb] = roasColor(c.roas);
                    const active = c.status === 'ENABLED' || c.status === 'ACTIVE' || c.status === 'ENABLE';
                    return (
                      <tr key={c.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                        <td style={{ padding: '7px 0' }}>{c.name}</td>
                        <td style={{ textAlign: 'right' }}>{tl(c.spend)}</td>
                        <td style={{ textAlign: 'right' }}><span style={{ color: cc, background: cb, padding: '1px 7px', borderRadius: 5, fontWeight: 600 }}>{Number(c.roas).toFixed(2)}x</span></td>
                        <td style={{ textAlign: 'right', color: active ? '#16a34a' : '#a8a29e' }}>{active ? 'Aktif' : 'Durdurulmuş'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}

      <p className="sub" style={{ marginTop: 4 }}>Veri: Adspirer (Google/Meta/TikTok Ads API). Search Console, sosyal medya takibi ve aylık SEO denetimi sıradaki adımlar.</p>
    </>
  );
}
