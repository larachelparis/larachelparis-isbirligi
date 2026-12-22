import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function Web() {
  const supabase = createClient();
  const { data: channels } = await supabase.from('web_channels').select('*').order('rank', { ascending: true });
  const { data: devices } = await supabase.from('web_devices').select('*').order('sessions', { ascending: false });
  const { data: friction } = await supabase.from('web_friction').select('*').order('rank', { ascending: true });
  const { data: meta } = await supabase.from('app_meta').select('value').eq('key', 'web_synced_at').maybeSingle();
  const syncedAt = meta?.value ? new Date(meta.value).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : null;

  const ch = channels || [], dv = devices || [], fr = friction || [];
  const total = ch.reduce((s, c) => s + Number(c.sessions), 0);
  const maxCh = Math.max(...ch.map((c) => Number(c.sessions)), 1);
  const totalDev = dv.reduce((s, d) => s + Number(d.sessions), 0);
  const mobile = dv.find((d) => d.device === 'Mobil');
  const mobilePct = mobile && totalDev ? Math.round(Number(mobile.sessions) / totalDev * 100) : 0;
  const social = ch.find((c) => c.channel === 'Sosyal medya');
  const socialPct = social && total ? (Number(social.sessions) / total * 100) : 0;

  // Otomatik içgörüler
  const insights = [];
  const badPage = fr.find((f) => Number(f.rage_clicks) >= 20 || Number(f.dead_clicks) >= 50);
  if (badPage) insights.push({ sev: 'critical', t: 'Sayfada ciddi kullanım sorunu', d: `${badPage.url} — ${num(badPage.rage_clicks)} öfke tıklaması + ${num(badPage.dead_clicks)} ölü tıklama. Çalışmayan bir buton/link olabilir; acilen incele (satış kaybettiriyor).` });
  if (socialPct < 1) insights.push({ sev: 'warning', t: 'Sosyal medya trafik getirmiyor', d: `Sosyal kanal son 3 günde toplam trafiğin %${socialPct.toFixed(1)}'i (${social ? social.sessions : 0} oturum). Sosyal medya neredeyse hiç ziyaretçi çevirmiyor — paylaşım/bio link stratejisi gözden geçir.` });
  if (mobilePct >= 70 && mobile && Number(mobile.scroll_depth) < 45) insights.push({ sev: 'warning', t: 'Mobil ağırlıklı ama scroll düşük', d: `Trafiğin %${mobilePct}'i mobil, ortalama scroll derinliği %${Number(mobile.scroll_depth).toFixed(0)}. Önemli içerik ve ürün CTA'larını mobilde üst kısma taşı.` });

  return (
    <>
      <h1 className="h1">Web analitiği</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Microsoft Clarity · mineaderm.com · son 3 gün. Ziyaretçi davranışı, kanallar ve kullanım sorunları.{syncedAt ? ` Son güncelleme: ${syncedAt}.` : ''}</p>

      <div className="metrics">
        <div className="mc"><p className="l">Toplam oturum (3g)</p><p className="v">{num(total)}</p></div>
        <div className="mc"><p className="l">Mobil payı</p><p className="v">%{mobilePct}</p></div>
        <div className="mc"><p className="l">Organik arama</p><p className="v">{num(ch.find((c) => c.channel === 'Organik arama')?.sessions || 0)}</p></div>
        <div className="mc"><p className="l">Açık uyarı</p><p className="v" style={{ color: insights.length ? '#dc2626' : '#16a34a' }}>{insights.length}</p></div>
      </div>

      {insights.length > 0 && (
        <div className="card">
          <h2>Otomatik içgörüler</h2>
          {insights.map((i, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: idx < insights.length - 1 ? '1px solid #f5f5f4' : 'none' }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap', background: i.sev === 'critical' ? '#fef2f2' : '#fffbeb', color: i.sev === 'critical' ? '#dc2626' : '#d97706' }}>{i.sev === 'critical' ? 'Kritik' : 'Uyarı'}</span>
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{i.t}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{i.d}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Trafik kanalları · son 3 gün</h2>
        {ch.map((c) => (
          <div className="row" key={c.id}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>{c.channel}</span>
                <b>{num(c.sessions)}</b>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: '#f5f5f4', marginTop: 4 }}>
                <div style={{ width: `${Math.round(Number(c.sessions) / maxCh * 100)}%`, height: 6, borderRadius: 3, background: c.channel === 'Sosyal medya' ? '#dc2626' : '#2563eb' }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Cihaz dağılımı</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Cihaz</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Oturum</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ort. scroll derinliği</th>
          </tr></thead>
          <tbody>
            {dv.map((d) => (
              <tr key={d.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                <td style={{ padding: '7px 0' }}>{d.device}</td>
                <td style={{ textAlign: 'right' }}>{num(d.sessions)}</td>
                <td style={{ textAlign: 'right' }}>%{Number(d.scroll_depth).toFixed(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>Kullanım sorunu olan sayfalar · öfke & ölü tıklamalar</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Öfke tıklaması = kullanıcının sinirli/tekrarlı tıkladığı yer. Ölü tıklama = tıklanan ama tepki vermeyen öğe. Yüksek değerler kırık bir öğeye işaret eder.</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 0' }}>Sayfa</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Öfke</th>
            <th style={{ fontWeight: 400, textAlign: 'right' }}>Ölü</th>
          </tr></thead>
          <tbody>
            {fr.map((f) => {
              const bad = Number(f.rage_clicks) >= 20 || Number(f.dead_clicks) >= 50;
              return (
                <tr key={f.id} style={{ borderTop: '1px solid #f5f5f4', background: bad ? '#fef2f2' : 'transparent' }}>
                  <td style={{ padding: '7px 0', fontSize: 12 }}>{f.url}</td>
                  <td style={{ textAlign: 'right', fontWeight: bad ? 600 : 400, color: Number(f.rage_clicks) >= 20 ? '#dc2626' : '#1c1917' }}>{num(f.rage_clicks)}</td>
                  <td style={{ textAlign: 'right', fontWeight: bad ? 600 : 400, color: Number(f.dead_clicks) >= 50 ? '#dc2626' : '#1c1917' }}>{num(f.dead_clicks)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Microsoft Clarity (davranış, son 3 gün). Arama sorgusu/pozisyon verisi <a href="/seo" style={{ color: '#2563eb' }}>SEO denetimi</a> sayfasında (Search Console ✓ bağlı).</p>
    </>
  );
}
