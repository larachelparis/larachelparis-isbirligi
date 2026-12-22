import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import { num } from '../../../lib/ui';
import { skorRenk } from '../../../lib/ytScore';

export const dynamic = 'force-dynamic';

function Rozet({ pct, kucuk }) {
  const [c, bg] = skorRenk(pct);
  return (
    <span style={{
      display: 'inline-block', minWidth: kucuk ? 38 : 46, textAlign: 'center',
      fontSize: kucuk ? 11.5 : 13, fontWeight: 700, padding: kucuk ? '2px 6px' : '3px 8px',
      borderRadius: 6, background: bg, color: c,
    }}>{pct == null ? '—' : '%' + pct}</span>
  );
}

export default async function VideoAnaliz() {
  const supabase = createClient();
  const [{ data: vidData }, { data: skorData }, { data: kanalData }] = await Promise.all([
    supabase.from('yt_videos').select('*').order('published_at', { ascending: false }),
    supabase.from('yt_video_scores').select('*').order('scored_at', { ascending: false }),
    supabase.from('yt_channels').select('*').limit(1),
  ]);

  const videolar = vidData || [];
  const kanal = (kanalData || [])[0];

  // Her video için en güncel skor
  const sonSkor = {};
  for (const s of skorData || []) if (!sonSkor[s.video_id]) sonSkor[s.video_id] = s;

  if (!videolar.length) {
    return (
      <>
        <h1 className="h1">Video analizi</h1>
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
            Henüz video verisi yok. Sırayla çalıştır:<br />
            <code>python backend/sync_yt_videos.py</code> → envanteri çeker<br />
            <code>python backend/score_yt_videos.py</code> → puanlar
          </p>
        </div>
      </>
    );
  }

  const puanli = videolar.filter((v) => sonSkor[v.video_id]);
  const ort = puanli.length
    ? Math.round(puanli.reduce((a, v) => a + (sonSkor[v.video_id].score_pct || 0), 0) / puanli.length)
    : null;
  const riskli = puanli.filter((v) => sonSkor[v.video_id].risk_clickbait).length;
  const aisiz = puanli.filter((v) => !sonSkor[v.video_id].ai_used).length;
  const uzun = videolar.filter((v) => !v.is_short).length;
  const altyazili = videolar.filter((v) => v.has_caption).length;

  // Düzeltme potansiyeli: düşük skor + yüksek izlenme önce
  const sirali = [...videolar].sort((a, b) => {
    const sa = sonSkor[a.video_id]?.score_pct ?? 999;
    const sb2 = sonSkor[b.video_id]?.score_pct ?? 999;
    if (sa !== sb2) return sa - sb2;
    return (b.view_count || 0) - (a.view_count || 0);
  });

  // "Sonraki videolarda dikkat" listesi: son skorların KRİTER bazlı bulgularını topla —
  // aynı hata 40 videoda tekrarlanıyorsa tek tek video açmak yerine burada tek satırda görünsün.
  // (gelin-aksesuari panelindeki bölümün aynısı)
  // DİKKAT: Supabase tek istekte en fazla 1000 satır döndürür; 94 video × ~47 kriter ≈ 4.400
  // bulgu var. Sayfalamadan çekilirse liste eksik veriyle sessizce yanlış hesaplanır.
  const sonSkorIds = Object.values(sonSkor).map((x) => x.id);
  const bulguData = [];
  for (let i = 0; sonSkorIds.length; i += 1000) {
    const { data: parca } = await supabase
      .from('yt_score_findings')
      .select('criterion,label,points,points_max,verdict,fix_hint,reason')
      .in('score_id', sonSkorIds)
      .range(i, i + 999);
    bulguData.push(...(parca || []));
    if (!parca || parca.length < 1000) break;
  }
  const kriter = new Map();
  for (const b of bulguData || []) {
    if (b.verdict === 'gecti' || b.verdict === 'olculemedi') continue;
    const k = kriter.get(b.criterion) || { label: b.label, video: 0, kayip: 0, fix: {}, max: b.points_max };
    k.video++; k.kayip += Math.max(0, (b.points_max || 0) - (b.points || 0));
    const f = (b.fix_hint || b.reason || '').trim();
    if (f) k.fix[f] = (k.fix[f] || 0) + 1;
    kriter.set(b.criterion, k);
  }
  const dikkat = [...kriter.values()]
    .map((k) => ({ ...k, oneri: Object.entries(k.fix).sort((a, b) => b[1] - a[1])[0]?.[0] || '' }))
    .sort((a, b) => b.kayip - a.kayip)
    .slice(0, 8);

  return (
    <>
      <h1 className="h1">Video analizi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        {kanal ? `${kanal.title} · ${num(kanal.subscriber_count)} abone · ` : ''}
        Videolar <b>Video Değerlendirme Standardı v3.0</b>&apos;a göre puanlanır.
        Faz 1: metadata + GEO. Performans bloğu (CTR, izlenme yüzdesi) OAuth gerektirir — henüz yok.
      </p>

      <div className="metrics">
        <div className="mc"><p className="l">Video</p><p className="v">{videolar.length}</p></div>
        <div className="mc"><p className="l">Ortalama skor</p>
          <p className="v" style={{ color: skorRenk(ort)[0] }}>{ort == null ? '—' : '%' + ort}</p></div>
        <div className="mc"><p className="l">Uzun form</p>
          <p className="v" style={{ color: uzun ? '#1c1917' : '#dc2626' }}>{uzun}</p></div>
        <div className="mc"><p className="l">Altyazılı</p>
          <p className="v" style={{ color: altyazili ? '#1c1917' : '#dc2626' }}>{altyazili}/{videolar.length}</p></div>
        <div className="mc"><p className="l">Politika riski</p>
          <p className="v" style={{ color: riskli ? '#dc2626' : '#16a34a' }}>{riskli}</p></div>
      </div>

      {dikkat.length > 0 && (
        <div className="card" style={{ background: '#f0f9ff', borderColor: '#bae6fd' }}>
          <h2 style={{ margin: '0 0 4px', color: '#0c4a6e' }}>📋 Sonraki videolarda dikkat — en çok puan kaybettiren {dikkat.length} kriter</h2>
          <p className="sub" style={{ margin: '0 0 10px' }}>
            Tüm videoların son puanlamalarından toplanmıştır; kayıp puana göre sıralı.
            Yeni video yüklerken bu listeyi kontrol listesi gibi kullan.
          </p>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {dikkat.map((k, i) => (
              <li key={i} style={{ fontSize: 13.5, color: '#0c4a6e', lineHeight: 1.55 }}>
                <b>{k.label}</b>
                <span style={{ marginLeft: 6, fontSize: 11.5, background: '#fff', border: '1px solid #bae6fd', borderRadius: 999, padding: '1px 8px', color: '#0369a1', whiteSpace: 'nowrap' }}>
                  {k.video} video · −{k.kayip} puan
                </span>
                {k.oneri && <div style={{ fontSize: 12.5, color: '#075985', marginTop: 2 }}>→ {k.oneri.slice(0, 160)}</div>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {uzun === 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <h2 style={{ color: '#991b1b' }}>🔴 Uzun form içerik yok — GEO skoru yapısal olarak sıfır</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#991b1b', lineHeight: 1.7 }}>
            {videolar.length} videonun tamamı Shorts. AI Overviews / ChatGPT / Perplexity&apos;nin YouTube
            alıntılarının <b>%94&apos;ü uzun form</b> — Shorts pratikte alıntılanmıyor. Bu bir metadata sorunu
            değil, <b>format kararı</b>: AI görünürlüğü isteniyorsa 8–15 dakikalık eğitim/talimat videoları
            üretilmeli. Bölümler, bitiş ekranı, kart ve oynatma listesi mekanikleri de ancak uzun formda çalışır.
          </p>
        </div>
      )}

      {aisiz > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e', lineHeight: 1.7 }}>
            ⚠ <b>{aisiz} video yalnızca deterministik puanlandı</b> (AI değerlendirmesi çalışmadı —
            genelde Anthropic API kredisi bittiğinde olur). Bu videolarda başlık kalitesi, thumbnail
            görseli, vaat tutarlılığı ve politika uyumu <b>ölçülmedi</b>; yüzdeleri daha dar bir
            tabana göre hesaplandı ve diğerleriyle doğrudan kıyaslanamaz.
            Kredi yüklendikten sonra: <code>py backend/score_yt_videos.py aisiz</code>
          </p>
        </div>
      )}

      {altyazili === 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e', lineHeight: 1.7 }}>
            ⚠ <b>Hiçbir videoda altyazı yok.</b> Hem erişilebilirlik kaybı (Shorts çoğunlukla sesi kapalı
            izlenir) hem de AI alıntılanmasının ön koşulu. En çok izlenen 10 videodan başlayarak altyazı
            eklemek düşük emek / yüksek etkili iş.
          </p>
        </div>
      )}

      <div className="card">
        <h2>Videolar · düzeltme önceliğine göre</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          En düşük skorlu ve en çok izlenenler üstte — düzeltme potansiyeli en yüksek olanlar.
          <b> Videoya tıkla → kriter kırılımı ve düzeltme önerileri.</b>
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Video</th>
              <th style={{ fontWeight: 400, textAlign: 'center' }}>Skor</th>
              <th style={{ fontWeight: 400, textAlign: 'center' }}>GEO</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>İzlenme</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Yorum</th>
            </tr></thead>
            <tbody>
              {sirali.map((v) => {
                const s = sonSkor[v.video_id];
                return (
                  <tr key={v.video_id} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '8px 0' }}>
                      <Link href={`/sosyal/video-analiz/${v.video_id}`}
                        style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}>
                        {v.title}
                      </Link>
                      <div style={{ fontSize: 11, color: '#a8a29e', marginTop: 2 }}>
                        {(v.published_at || '').slice(0, 10)} · {v.duration_sec}sn
                        <span style={{
                          marginLeft: 6, padding: '1px 5px', borderRadius: 4, fontSize: 10,
                          background: v.is_short ? '#fef2f2' : '#f0fdf4',
                          color: v.is_short ? '#dc2626' : '#16a34a',
                        }}>{v.is_short ? 'Shorts' : 'Uzun form'}</span>
                        {!v.has_caption && <span style={{ marginLeft: 5, color: '#d97706' }}>· altyazı yok</span>}
                        {s?.risk_clickbait && <span style={{ marginLeft: 5, color: '#dc2626', fontWeight: 600 }}>· ⚠ vaat riski</span>}
                        {s && !s.ai_used && <span style={{ marginLeft: 5, color: '#d97706' }}>· AI yok</span>}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}><Rozet pct={s?.score_pct} /></td>
                    <td style={{ textAlign: 'center' }}>
                      {v.is_short
                        ? <span style={{ fontSize: 11, color: '#a8a29e' }}>—</span>
                        : <Rozet pct={s?.geo_pct} kucuk />}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 500 }}>{num(v.view_count)}</td>
                    <td style={{ textAlign: 'right', color: v.comment_count ? '#1c1917' : '#dc2626' }}>
                      {num(v.comment_count)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ background: '#fafaf9' }}>
        <h2>Ölçüm kapsamı</h2>
        <p className="sub" style={{ margin: 0, lineHeight: 1.7 }}>
          <b>Ölçülüyor:</b> başlık, açıklama, hashtag, etiket, altyazı varlığı, oynatma listesi, thumbnail
          (görsel dahil AI değerlendirmesi), politika/iddia uyumu, GEO yapı kriterleri.<br />
          <b>Ölçülemiyor (Faz 2 · OAuth gerekir):</b> CTR, gösterim, ortalama izlenme yüzdesi, tutma eğrisi,
          trafik kaynağı; altyazının elle mi düzeltildiği; transkript metni.<br />
          <b>Elle girilir:</b> bitiş ekranı, kart, sabitlenmiş yorum, sözlü CTA — video detayından işaretle.
        </p>
      </div>
    </>
  );
}
