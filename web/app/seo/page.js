import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const SEV = {
  high: ['Yüksek', '#dc2626', '#fef2f2'],
  medium: ['Orta', '#d97706', '#fffbeb'],
  low: ['Düşük', '#0891b2', '#ecfeff'],
};

export default async function Seo() {
  const supabase = createClient();
  const { data: ov } = await supabase.from('seo_overview').select('*').single();
  const { data: findings } = await supabase.from('seo_findings').select('*').order('rank', { ascending: true });
  const { data: gsc } = await supabase.from('gsc_overview').select('*').single();
  const { data: gscQ } = await supabase.from('gsc_queries').select('*').order('rank', { ascending: true });
  const { data: gscP } = await supabase.from('gsc_pages').select('*').order('rank', { ascending: true });
  const { data: metaRows } = await supabase.from('app_meta').select('key,value').in('key', ['ai_visibility']);
  const parseMeta = (k) => { try { return JSON.parse(metaRows?.find((m) => m.key === k)?.value || ''); } catch { return null; } };
  const aiVis = parseMeta('ai_visibility');

  if (!ov) return (<><h1 className="h1">SEO</h1><div className="card"><p className="sub">SEO denetimi henüz çalışmadı.</p></div></>);

  const fnd = findings || [];
  const highCount = fnd.filter((f) => f.severity === 'high').length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>SEO denetimi</h1>
        <span className="chip" style={{ background: '#eff6ff', color: '#2563eb' }}>{ov.domain}</span>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Son denetim: {ov.audit_date} · aylık otomatik çalışacak şekilde tasarlandı</p>

      <div className="metrics">
        <div className="mc"><p className="l">Organik tıklama</p><p className="v">{gsc ? num(gsc.clicks) : '—'}</p></div>
        <div className="mc"><p className="l">Google gösterimi</p><p className="v">{gsc ? num(gsc.impressions) : '—'}</p></div>
        <div className="mc"><p className="l">Ortalama sıra</p><p className="v">{gsc?.position ?? '—'}</p></div>
        <div className="mc"><p className="l">Açık bulgu (yüksek)</p><p className="v" style={{ color: highCount ? '#dc2626' : '#16a34a' }}>{highCount}</p></div>
      </div>

      {aiVis && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginBottom: 12 }}>
          {aiVis && (
            <div className="card" style={{ margin: 0 }}>
              <h2>🤖 AI görünürlüğü (ChatGPT vb.)</h2>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}>
                {Object.entries(aiVis).slice(0, 6).map(([k, v]) => (
                  <div key={k}><p style={{ margin: 0, color: '#a8a29e', fontSize: 11.5 }}>{k}</p><p style={{ margin: 0, fontWeight: 600 }}>{typeof v === 'number' ? num(v) : String(v).slice(0, 40)}</p></div>
                ))}
              </div>
              <p className="sub" style={{ margin: '8px 0 0' }}>AI asistanlarda marka anılma ölçümü — aylık yenilenir.</p>
            </div>
          )}
        </div>
      )}

      {gsc && (
        <div className="card">
          <h2>Search Console · gerçek arama (son 1 yıl)</h2>
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', margin: '4px 0 12px' }}>
            <div><p className="sub" style={{ margin: 0 }}>Tıklama</p><p style={{ margin: 0, fontWeight: 600 }}>{num(gsc.clicks)}</p></div>
            <div><p className="sub" style={{ margin: 0 }}>Gösterim</p><p style={{ margin: 0, fontWeight: 600 }}>{num(gsc.impressions)}</p></div>
            <div><p className="sub" style={{ margin: 0 }}>CTR</p><p style={{ margin: 0, fontWeight: 600 }}>%{Number(gsc.ctr).toFixed(1)}</p></div>
            <div><p className="sub" style={{ margin: 0 }}>Ort. pozisyon</p><p style={{ margin: 0, fontWeight: 600 }}>{Number(gsc.position).toFixed(1)}</p></div>
            <div><p className="sub" style={{ margin: 0 }}>Markalı tıklama</p><p style={{ margin: 0, fontWeight: 600, color: '#d97706' }}>%{gsc.clicks ? Math.round(gsc.branded_clicks / gsc.clicks * 100) : 0}</p></div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: '#fffbeb', padding: 10, borderRadius: 8, marginBottom: 12 }}>
            <span style={{ color: '#d97706' }}>⚠</span>
            <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>Organik tıklamaların ~%{gsc.clicks ? Math.round(gsc.branded_clicks / gsc.clicks * 100) : 0}'i <b>markalı</b> ("mineaderm ...") aramalardan. Yani çoğunlukla seni zaten tanıyanlar buluyor. Jenerik kategori terimlerinde ("güneş kremi", "c vitamini serum") görünürlük zayıf — asıl büyüme buradan gelir.</p>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Arama terimi</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Tıklama</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Gösterim</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Pozisyon</th>
            </tr></thead>
            <tbody>
              {(gscQ || []).map((q) => (
                <tr key={q.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>{q.query} {q.branded && <span style={{ fontSize: 10, color: '#a8a29e' }}>· marka</span>}</td>
                  <td style={{ textAlign: 'right', fontWeight: 500 }}>{num(q.clicks)}</td>
                  <td style={{ textAlign: 'right' }}>{num(q.impressions)}</td>
                  <td style={{ textAlign: 'right' }}>{Number(q.position).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(gscP || []).length > 0 && (
        <div className="card">
          <h2>📄 En çok trafik alan sayfaların · Search Console</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Hangi sayfa Google'dan ne kadar tıklama alıyor ve o sayfaya en çok tıklama getiren arama. Düşük CTR + yüksek gösterim = başlık/meta iyileştirme fırsatı.</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Sayfa</th>
                <th style={{ fontWeight: 400 }}>En çok getiren arama</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Tıklama</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Gösterim</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>CTR</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Poz.</th>
              </tr></thead>
              <tbody>
                {gscP.slice(0, 25).map((p) => (
                  <tr key={p.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '7px 0', maxWidth: 240 }}><a href={p.page} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontSize: 12 }}>{p.page.replace(/^https?:\/\/mineaderm\.com/, '') || '/'}</a></td>
                    <td style={{ fontSize: 12, color: '#57534e' }}>{p.top_query || '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 500 }}>{num(p.clicks)}</td>
                    <td style={{ textAlign: 'right' }}>{num(p.impressions)}</td>
                    <td style={{ textAlign: 'right', color: Number(p.ctr) < 1 ? '#dc2626' : '#57534e' }}>%{Number(p.ctr).toFixed(1)}</td>
                    <td style={{ textAlign: 'right' }}>{Number(p.position).toFixed(0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Bulgular ve öneriler</h2>
        {fnd.map((f, i) => {
          const [lbl, c, bg] = SEV[f.severity] || SEV.low;
          return (
            <div key={f.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 0', borderBottom: i < fnd.length - 1 ? '1px solid #f5f5f4' : 'none' }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap', background: bg, color: c }}>{lbl}</span>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{f.title} <span style={{ fontSize: 12, color: '#a8a29e', fontWeight: 400 }}>· {f.category}</span></p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{f.detail}</p>
                {f.solution && <p style={{ margin: '5px 0 0', fontSize: 12.5, color: '#0c4a6e', background: '#f0f9ff', border: '1px solid #e0f2fe', borderRadius: 7, padding: '6px 9px' }}>💡 <b>Çözüm:</b> {f.solution}</p>}
              </div>
            </div>
          );
        })}
      </div>

      <p className="sub" style={{ marginTop: 4 }}>Veri: Google Search Console (tıklama, gösterim, sıra) + site denetimi (Firecrawl). Kelime fırsatları: <a href="/kelime" style={{ color: '#2563eb' }}>Kelime Fırsatları</a>.</p>
    </>
  );
}
