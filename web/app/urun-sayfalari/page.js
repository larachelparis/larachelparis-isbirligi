import { createClient } from '../../lib/supabase/server';

export const dynamic = 'force-dynamic';

const skorRenk = (s) => (s >= 70 ? '#16a34a' : s >= 50 ? '#d97706' : '#dc2626');
const ONEM = { yuksek: ['Yüksek', '#dc2626', '#fef2f2'], orta: ['Orta', '#d97706', '#fffbeb'], dusuk: ['Düşük', '#78716c', '#f5f5f4'] };
const KAT_ADI = { baslik: 'Başlık', icerik: 'İçerik', gorseller: 'Görseller', guven: 'Güven', donusum: 'Dönüşüm', seo: 'SEO' };

export default async function UrunSayfalari() {
  const supabase = createClient();
  const { data: audits } = await supabase.from('landing_page_audits').select('*').order('score', { ascending: true });
  const { data: tpl } = await supabase.from('landing_page_template_audit').select('data,updated_at').maybeSingle();
  const items = audits || [];
  const t = tpl?.data || null;

  const when = items.length
    ? new Date(items.map((i) => i.updated_at).sort().at(-1)).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
    : null;
  const ort = items.length ? Math.round(items.reduce((s, i) => s + (i.score || 0), 0) / items.length) : 0;
  const iyi = items.filter((i) => i.score >= 70).length;
  const yuksekSorun = items.reduce((s, i) => s + ((i.sorunlar || []).filter((x) => x.onem === 'yuksek').length), 0);

  return (
    <>
      <h1 className="h1">Ürün Sayfaları · Landing Page Denetimi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        mineaderm.com ürün sayfalarının dönüşüm (CRO) denetimi — başlık, içerik, görseller, güven sinyalleri, dönüşüm öğeleri ve SEO.
        {when ? ` Son denetim: ${when}.` : ''} Detay için ürüne tıkla.
      </p>

      {items.length === 0 ? (
        <div className="card"><p className="sub">Henüz denetim verisi yok — analiz kısa süre içinde dolacak.</p></div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Denetlenen sayfa</p><p className="v">{items.length}</p></div>
            <div className="mc"><p className="l">Ortalama skor</p><p className="v" style={{ color: skorRenk(ort) }}>{ort}</p></div>
            <div className="mc"><p className="l">İyi durumda (70+)</p><p className="v" style={{ color: '#16a34a' }}>{iyi}</p></div>
            <div className="mc"><p className="l">Yüksek öncelikli sorun</p><p className="v" style={{ color: yuksekSorun ? '#dc2626' : '#16a34a' }}>{yuksekSorun}</p></div>
          </div>

          {t && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <h2 style={{ margin: 0 }}>Şablon Denetimi (tüm sayfalar için ortak)</h2>
                <span style={{ fontSize: 13, fontWeight: 700, color: skorRenk(t.skor || 0) }}>Skor: {t.skor}</span>
              </div>
              <p className="sub" style={{ marginBottom: 10 }}>{t.ozet}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {(t.bolumler || []).map((b) => (
                  <span key={b.ad} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 8, background: '#f5f5f4', color: '#44403c' }}>
                    {b.ad}: <b style={{ color: skorRenk(b.skor || 0) }}>{b.skor}</b>
                  </span>
                ))}
              </div>
              {(t.oncelikli_aksiyonlar || []).slice(0, 6).map((a, i) => {
                const o = ONEM[a.onem] || ONEM.dusuk;
                return (
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', borderBottom: '1px solid #f5f5f4' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: o[2], color: o[1], whiteSpace: 'nowrap' }}>{o[0]}</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: 0, fontSize: 13.5 }}>{a.aksiyon}</p>
                      {a.beklenen_etki && <p style={{ margin: '2px 0 0', fontSize: 12, color: '#78716c' }}>Beklenen etki: {a.beklenen_etki}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Sayfa skorları <span style={{ fontSize: 12.5, fontWeight: 400, color: '#a8a29e' }}>— düşükten yükseğe</span></h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: '#78716c', fontSize: 12 }}>
                    <th style={{ padding: '6px 8px' }}>Ürün</th>
                    <th style={{ padding: '6px 8px' }}>Skor</th>
                    <th style={{ padding: '6px 8px' }}>Zayıf boyutlar</th>
                    <th style={{ padding: '6px 8px' }}>Yüksek sorun</th>
                    <th style={{ padding: '6px 8px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const zayif = Object.entries(i.scores || {}).filter(([, v]) => v < 60).sort((a, b) => a[1] - b[1]).slice(0, 3);
                    const yks = (i.sorunlar || []).filter((x) => x.onem === 'yuksek').length;
                    return (
                      <tr key={i.handle} style={{ borderTop: '1px solid #f5f5f4' }}>
                        <td style={{ padding: '8px' }}>
                          <a href={`/urun-sayfalari/${i.handle}`} style={{ color: '#1c1917', fontWeight: 500, textDecoration: 'none' }}>{i.title}</a>
                        </td>
                        <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                          <span style={{ fontWeight: 700, color: skorRenk(i.score || 0) }}>{i.score}</span>
                          <span style={{ display: 'inline-block', marginLeft: 8, width: 70, height: 6, borderRadius: 4, background: '#f5f5f4', verticalAlign: 'middle' }}>
                            <span style={{ display: 'block', width: `${i.score || 0}%`, height: 6, borderRadius: 4, background: skorRenk(i.score || 0) }} />
                          </span>
                        </td>
                        <td style={{ padding: '8px' }}>
                          {zayif.length === 0 ? <span style={{ color: '#16a34a', fontSize: 12.5 }}>—</span>
                            : zayif.map(([k, v]) => (
                              <span key={k} style={{ fontSize: 11.5, marginRight: 6, padding: '2px 7px', borderRadius: 6, background: '#fef2f2', color: '#dc2626' }}>
                                {KAT_ADI[k] || k} {v}
                              </span>
                            ))}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'center', color: yks ? '#dc2626' : '#a8a29e', fontWeight: yks ? 700 : 400 }}>{yks || '—'}</td>
                        <td style={{ padding: '8px' }}>
                          <a href={`/urun-sayfalari/${i.handle}`} style={{ fontSize: 12.5, color: '#2563eb' }}>Detay →</a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
