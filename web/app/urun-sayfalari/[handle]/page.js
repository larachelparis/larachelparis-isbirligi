import { createClient } from '../../../lib/supabase/server';
import ScoreCards from './ScoreCards';

export const dynamic = 'force-dynamic';

const skorRenk = (s) => (s >= 70 ? '#16a34a' : s >= 50 ? '#d97706' : '#dc2626');
const ONEM = { yuksek: ['Yüksek', '#dc2626', '#fef2f2'], orta: ['Orta', '#d97706', '#fffbeb'], dusuk: ['Düşük', '#78716c', '#f5f5f4'] };
const KAT_ADI = { baslik: 'Başlık', icerik: 'İçerik & Copy', gorseller: 'Görseller', guven: 'Güven Sinyalleri', donusum: 'Dönüşüm Öğeleri', seo: 'SEO' };

export default async function UrunSayfaDetay({ params }) {
  const handle = decodeURIComponent(params.handle);
  const supabase = createClient();
  const { data: i } = await supabase.from('landing_page_audits').select('*').eq('handle', handle).maybeSingle();

  if (!i) return <p>Denetim bulunamadı. <a href="/urun-sayfalari" style={{ color: '#2563eb' }}>Geri</a></p>;

  const when = i.updated_at ? new Date(i.updated_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const sorunlar = (i.sorunlar || []).slice().sort((a, b) => {
    const w = { yuksek: 0, orta: 1, dusuk: 2 };
    return (w[a.onem] ?? 3) - (w[b.onem] ?? 3);
  });

  return (
    <>
      <p style={{ margin: '0 0 8px' }}><a href="/urun-sayfalari" style={{ fontSize: 13, color: '#2563eb' }}>← Ürün Sayfaları</a></p>
      <h1 className="h1" style={{ marginBottom: 4 }}>{i.title}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        <a href={i.url} target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>{i.url}</a>
        {i.price ? ` · ${Number(i.price).toLocaleString('tr-TR')} TL` : ''}
        {when ? ` · Denetim: ${when}` : ''}
      </p>

      <ScoreCards score={i.score} scores={i.scores || {}} sorunlar={i.sorunlar || []} guclu={i.guclu || []} />

      {i.ozet && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Özet</h2>
          <p style={{ margin: 0, fontSize: 14 }}>{i.ozet}</p>
        </div>
      )}

      {(i.guclu || []).length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Güçlü yönler</h2>
          {(i.guclu || []).map((g, k) => (
            <p key={k} style={{ margin: '4px 0', fontSize: 13.5, color: '#166534' }}>✓ {g}</p>
          ))}
        </div>
      )}

      {sorunlar.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Sorunlar & öneriler</h2>
          {sorunlar.map((s, k) => {
            const o = ONEM[s.onem] || ONEM.dusuk;
            return (
              <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid #f5f5f4' }}>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: o[2], color: o[1], whiteSpace: 'nowrap' }}>{o[0]}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500 }}>
                    {s.sorun}
                    {s.kategori && <span style={{ marginLeft: 8, fontSize: 10.5, color: '#a8a29e' }}>{KAT_ADI[s.kategori] || s.kategori}</span>}
                  </p>
                  {s.oneri && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#0c4a6e', background: '#f0f9ff', border: '1px solid #e0f2fe', borderRadius: 7, padding: '6px 9px' }}>💡 {s.oneri}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(i.hizli_kazanimlar || []).length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Hızlı kazanımlar</h2>
          {(i.hizli_kazanimlar || []).map((h, k) => (
            <p key={k} style={{ margin: '4px 0', fontSize: 13.5 }}>⚡ {h}</p>
          ))}
        </div>
      )}

      {(i.ab_test || []).length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>A/B test fikirleri</h2>
          {(i.ab_test || []).map((a, k) => (
            <p key={k} style={{ margin: '4px 0', fontSize: 13.5 }}>🧪 {a}</p>
          ))}
        </div>
      )}
    </>
  );
}
