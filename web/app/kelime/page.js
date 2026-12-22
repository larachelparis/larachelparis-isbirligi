import { createClient } from '../../lib/supabase/server';
import { ACT, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

export default async function Kelime() {
  const supabase = createClient();
  const { data: kw } = await supabase
    .from('keyword_opportunities')
    .select('*, products(title)')
    .neq('action', 'var')
    .order('search_volume', { ascending: false });
  const { data: ranks } = await supabase.from('seo_rankings').select('*').order('position', { ascending: true, nullsFirst: false }).limit(40);
  const { data: compKw } = await supabase.from('competitor_keywords').select('*').order('volume', { ascending: false }).limit(40);
  const { data: gscOpps } = await supabase.from('gsc_keyword_opps').select('*').order('opp_score', { ascending: false });
  const gsc = gscOpps || [];
  const gscUpdated = gsc.length ? gsc.map((g) => g.updated_at).sort().at(-1) : null;

  const posColor = (p) => (p == null ? '#a8a29e' : p <= 3 ? '#16a34a' : p <= 10 ? '#65a30d' : p <= 30 ? '#d97706' : '#dc2626');
  const gaps = (compKw || []).filter((c) => c.our_position == null || (c.competitor_position && c.our_position > c.competitor_position));
  // Hızlı kazanç (yalnız Search Console): zaten ilk sayfa sınırındayız (4–15. sıra) ve
  // Google bizi sık gösteriyor (90 günde 300+ gösterim) — birkaç sıra yükselmek trafiği katlar.
  const hizli = (g) => g.position > 3 && g.position <= 15 && Number(g.impressions) >= 300;
  const hizliKazanc = gsc.filter(hizli);

  return (
    <>
      <h1 className="h1">Kelime Fırsatları</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        <b>Search Console</b> verisi: gerçek Google talebi ve sıramız, haftalık otomatik.
        {gscUpdated ? ` GSC güncelleme: ${new Date(gscUpdated).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}.` : ''}
      </p>

      {gsc.length > 0 && (
        <div className="card">
          <h2>🔍 Search Console kelime fırsatları ({gsc.length})</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>
            Google'da <b>zaten göründüğümüz</b> ama ilk 3'te olmadığımız aramalar — birkaç sıra yükselince büyük trafik.
            Yüksek gösterim + düşük sıra = kaçan fırsat. <span style={{ color: '#16a34a', fontWeight: 600 }}>🟢 = hızlı kazanç</span> (4–15. sıradayız ve gösterim yüksek — birkaç sıra yükselince trafik katlanır).
            {hizliKazanc.length > 0 && <> <b>{hizliKazanc.length} hızlı kazanç</b> var.</>}
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Arama kelimesi</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıramız</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Gösterim/90g</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Tıklama</th>
                <th style={{ fontWeight: 400 }}></th>
              </tr></thead>
              <tbody>
                {gsc.slice(0, 60).map((g) => {
                  const quick = hizli(g);
                  return (
                    <tr key={g.query} style={{ borderTop: '1px solid #f5f5f4', background: quick ? '#f0fdf4' : 'transparent' }}>
                      <td style={{ padding: '7px 0', fontWeight: quick ? 600 : 400 }}>{g.query}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: posColor(g.position) }}>{Number(g.position).toFixed(1)}</td>
                      <td style={{ textAlign: 'right' }}>{num(g.impressions)}</td>
                      <td style={{ textAlign: 'right', color: g.clicks ? '#1c1917' : '#dc2626' }}>{g.clicks || 0}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{quick && <span style={{ fontSize: 11, fontWeight: 600, color: '#16a34a' }}>🟢 hızlı kazanç</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sub" style={{ margin: '8px 0 0', fontSize: 11.5 }}>Gösterim = son 90 günde Google'da kaç kez göründük.</p>
        </div>
      )}

      {(ranks || []).length > 0 && (
        <div className="card">
          <h2>📈 Google sıralamaların · mineaderm.com</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kelime</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıra</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Hacim/ay</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Zorluk</th>
            </tr></thead>
            <tbody>
              {ranks.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0' }}>{r.keyword}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: posColor(r.position) }}>{r.position ?? '100+'}</td>
                  <td style={{ textAlign: 'right' }}>{num(r.volume)}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{r.seo_difficulty ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {gaps.length > 0 && (
        <div className="card">
          <h2>🎯 Rakibin aldığı, senin almadığın kelimeler</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Rakip ilk 100'de, sen ya yoksun ya gerideysin — içerik/başlık hedefi olarak değerlendir.</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kelime</th>
              <th style={{ fontWeight: 400 }}>Rakip</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Rakip sırası</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Senin sıran</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Hacim/ay</th>
            </tr></thead>
            <tbody>
              {gaps.slice(0, 25).map((c) => (
                <tr key={c.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0' }}>{c.keyword}</td>
                  <td style={{ fontSize: 12, color: '#78716c' }}>{c.competitor_domain}</td>
                  <td style={{ textAlign: 'right', color: '#16a34a', fontWeight: 600 }}>{c.competitor_position ?? '—'}</td>
                  <td style={{ textAlign: 'right', color: posColor(c.our_position), fontWeight: 600 }}>{c.our_position ?? 'yok'}</td>
                  <td style={{ textAlign: 'right' }}>{num(c.volume)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h2>Başlık/içerik fırsatları</h2>
        {(!kw || kw.length === 0) && <p className="sub">Henüz fırsat yok.</p>}
        {(kw || []).map((k) => {
          const a = ACT[k.action] || ACT.aciklama;
          return (
            <div className="row" key={k.id}>
              <div style={{ flex: 1 }}>
                <p className="title">{k.keyword}</p>
                <p className="sub">{k.products?.title}{k.reason ? ` · ${k.reason}` : ''}</p>
              </div>
              <span style={{ fontWeight: 500, fontSize: 13 }}>{num(k.search_volume)}/ay</span>
              <span className="chip" style={{ background: a[1], color: a[2] }}>{a[0]}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}
