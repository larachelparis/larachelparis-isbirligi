import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';
import GenerateButton from './GenerateButton';
import BlogStatus from './BlogStatus';

export const dynamic = 'force-dynamic';

export default async function Blog() {
  const supabase = createClient();
  const { data } = await supabase.from('blog_ideas').select('*').order('rank', { ascending: true });
  const ideas = data || [];

  // --- Yayınlanan yazıların performansı (GA4 + Search Console, son 365 gün) ---
  const { data: perfAll } = await supabase.from('blog_performance').select('*').order('views', { ascending: false });
  const perf = (perfAll || []).filter((p) => p.is_article && p.lang === 'tr');
  const T = (f) => perf.reduce((s, p) => s + Number(p[f] || 0), 0);
  const topGor = T('views'), topKul = T('users'), topTik = T('clicks'), topGos = T('impressions');
  const genelCtr = topGos ? (topTik / topGos) * 100 : 0;
  // Eşiğe yakın: çok gösterim alıyor ama sırası kötü → küçük iyileştirme büyük tık getirir
  const esigeYakin = perf.filter((p) => Number(p.impressions) >= 500 && Number(p.position) > 10)
    .sort((a, b) => b.impressions - a.impressions);
  const sessiz = perf.filter((p) => !Number(p.views) && !Number(p.clicks));
  // Aynı yazı iki farklı blog yolunda (ör. /blogs/blog/x ve /blogs/haberler/x) → kopya içerik
  const slugOf = (p) => (p.path || '').split('/').filter(Boolean).pop();
  const slugMap = {};
  for (const p of perf) (slugMap[slugOf(p)] ||= []).push(p);
  const kopya = Object.entries(slugMap).filter(([, v]) => v.length > 1);
  const sure = (sn, kisi) => { const s = Math.round(Number(sn || 0) / Math.max(Number(kisi || 0), 1)); const d = Math.floor(s / 60); return d ? `${d}dk ${s % 60}sn` : `${s}sn`; };
  const kapali = (s) => s === 'Yayınlandı' || s === 'İptal';
  const acik = ideas.filter((b) => !kapali(b.status));
  const biten = ideas.filter((b) => kapali(b.status));

  const Satir = ({ b, soluk }) => (
    <div key={b.id} style={{ padding: '12px 0', borderBottom: '1px solid #f5f5f4', opacity: soluk ? 0.6 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {b.intent && <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: b.intent === 'Ticari' ? '#f0fdf4' : '#eff6ff', color: b.intent === 'Ticari' ? '#16a34a' : '#2563eb' }}>{b.intent}</span>}
        <span style={{ fontWeight: 600, fontSize: 14, flex: 1, minWidth: 180, textDecoration: b.status === 'İptal' ? 'line-through' : 'none' }}>{b.title}</span>
        <BlogStatus id={b.id} status={b.status} />
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', margin: '6px 0 0', fontSize: 12, color: '#78716c' }}>
        <span>🔑 <b style={{ color: '#1c1917' }}>{b.target_keyword}</b></span>
        <span>Hacim: {num(b.volume)}/ay</span>
        {b.position && <span>Mevcut sıra: <b style={{ color: '#d97706' }}>{b.position}.</b></span>}
        {b.linked_url && <span>↳ {b.linked_url}</span>}
      </div>
      <p style={{ margin: '5px 0 0', fontSize: 13, color: '#57534e' }}>{b.rationale}</p>
      {!soluk && <GenerateButton idea={{ title: b.title, keyword: b.target_keyword, url: b.linked_url, intent: b.intent }} />}
    </div>
  );

  return (
    <>
      <h1 className="h1">Blog tavsiyeleri</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Önce <b>yayınlanan yazıların gerçek performansı</b> (GA4 + Search Console, haftalık otomatik), altında Search Console verisinden üretilen <b>konu önerileri</b> — aylık yenilenir; Yayınlandı/İptal işaretlediklerin korunur. Her konuda <b>Yazıyı oluştur</b> ile yazım kurallarına uygun (insansı, SEO'lu, medikal kaynaklı, ürün linkli) tam blog yazısını üret, kopyalayıp siteye yapıştır.</p>

      {perf.length > 0 && (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Yayınlanan yazı</p><p className="v">{num(perf.length)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>son 365 gün trafiği olan</p></div>
            <div className="mc"><p className="l">Toplam görüntülenme</p><p className="v">{num(topGor)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{num(topKul)} kişi</p></div>
            <div className="mc"><p className="l">Google'dan tıklama</p><p className="v" style={{ color: topTik ? '#16a34a' : '#dc2626' }}>{num(topTik)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{num(topGos)} gösterim · TO %{genelCtr.toFixed(2)}</p></div>
            <div className="mc"><p className="l">Trafik almayan yazı</p><p className="v" style={{ color: sessiz.length ? '#d97706' : '#16a34a' }}>{num(sessiz.length)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>hiç görüntülenme/tık yok</p></div>
          </div>

          {(esigeYakin.length > 0 || kopya.length > 0) && (
            <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <h2 style={{ color: '#92400e' }}>Blog analizi · en büyük kazanç noktaları</h2>
              {esigeYakin.length > 0 && (
                <p style={{ margin: '0 0 8px', fontSize: 13.5, color: '#57534e' }}>
                  🎯 <b>{esigeYakin.length} yazı çok gösterim alıyor ama sırası düşük</b> — toplam{' '}
                  <b>{num(esigeYakin.reduce((s, p) => s + Number(p.impressions), 0))} gösterim</b>, yalnız{' '}
                  <b>{num(esigeYakin.reduce((s, p) => s + Number(p.clicks), 0))} tıklama</b>. Google bu yazıları
                  gösteriyor ama 10. sıranın altında olduğu için kimse tıklamıyor. Başlık/meta güncelleme ve içerik
                  derinleştirme burada en yüksek getiriyi verir.
                </p>
              )}
              {kopya.length > 0 && (
                <p style={{ margin: 0, fontSize: 13.5, color: '#57534e' }}>
                  ⚠️ <b>{kopya.length} yazı iki farklı adreste birden yayında</b> (ör. <code style={{ fontSize: 12 }}>/blogs/blog/…</code> ve{' '}
                  <code style={{ fontSize: 12 }}>/blogs/haberler/…</code>). Google gücü ikiye bölüyor — birini
                  seçip diğerine yönlendirme (301) ya da canonical ekle.
                </p>
              )}
            </div>
          )}

          <div className="card">
            <h2>Yayınlanan yazıların performansı · son 365 gün</h2>
            <p className="sub" style={{ margin: '0 0 10px' }}>
              Hangi yazı ne kadar trafik getirmiş. <b>Görüntülenme</b> = sayfanın kaç kez açıldığı (GA4);{' '}
              <b>tıklama/gösterim/sıra</b> = Google aramasından (Search Console). Sarı satırlar eşiğe yakın fırsatlar.
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
                <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                  <th style={{ fontWeight: 400, padding: '4px 0' }}>Yazı</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntülenme</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Son 28g</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Kişi başı süre</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Google tık</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Gösterim</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Sıra</th>
                </tr></thead>
                <tbody>
                  {perf.slice(0, 40).map((p) => {
                    const firsat = Number(p.impressions) >= 500 && Number(p.position) > 10;
                    return (
                      <tr key={p.path} style={{ borderTop: '1px solid #f5f5f4', background: firsat ? '#fffbeb' : 'transparent' }}>
                        <td style={{ padding: '7px 0', maxWidth: 320 }}>
                          <a href={p.path} target="_blank" rel="noreferrer" style={{ color: '#1c1917', textDecoration: 'none', fontWeight: firsat ? 600 : 400 }}>{p.title}</a>
                          {firsat && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 600, color: '#d97706' }}>🎯 fırsat</span>}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{num(p.views)}</td>
                        <td style={{ textAlign: 'right', color: Number(p.views_28d) ? '#16a34a' : '#d6d3d1' }}>{num(p.views_28d)}</td>
                        <td style={{ textAlign: 'right', color: '#78716c' }}>{sure(p.engagement_sec, p.users)}</td>
                        <td style={{ textAlign: 'right', color: Number(p.clicks) ? '#1c1917' : '#d6d3d1' }}>{num(p.clicks)}</td>
                        <td style={{ textAlign: 'right', color: '#78716c' }}>{num(p.impressions)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: p.position == null ? '#d6d3d1' : Number(p.position) <= 3 ? '#16a34a' : Number(p.position) <= 10 ? '#65a30d' : '#dc2626' }}>
                          {p.position == null ? '—' : Number(p.position).toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {perf.length > 40 && <p className="sub" style={{ margin: '8px 0 0', fontSize: 12 }}>İlk 40 yazı gösteriliyor ({num(perf.length)} yazıdan).</p>}
          </div>
        </>
      )}

      <div className="card">
        <h2>Önerilen konular · {num(acik.length)}</h2>
        {acik.length === 0 && <p className="sub">Açık öneri yok — aylık tarama yenilerini getirecek.</p>}
        {acik.map((b) => <Satir key={b.id} b={b} />)}
      </div>

      {biten.length > 0 && (
        <div className="card">
          <h2>İşlem yapılanlar · {num(biten.length)}</h2>
          {biten.map((b) => <Satir key={b.id} b={b} soluk />)}
        </div>
      )}

      <div className="card" style={{ background: '#fafaf9' }}>
        <h2>Yazım kuralları (oluştururken uygulanır)</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#57534e', lineHeight: 1.8 }}>
          <li>İnsansı, sohbet tonunda; değişken cümle ritmi (kısa + uzun)</li>
          <li>Yapay zeka klişeleri yasak ("Sonuç olarak", "Günümüz dünyasında"...)</li>
          <li>Aktif çatı, retorik sorular, günlük örnekler</li>
          <li>SEO: CTR'li H1, hiyerarşik H2/H3, ilk 100 kelimede anahtar kelime, ≤160 karakter meta</li>
          <li>2-3 dahili link fırsatı (kalın), ürün linkleri</li>
          <li>Mayo/Cleveland Clinic + üniversite kaynakları, kaynakça + linkler</li>
          <li>Konumlandırma: "Dermatolog tavsiyeli", dermokozmetik, klinik test — abartılı/yanlış sağlık iddiası yok</li>
        </ul>
      </div>
    </>
  );
}
