import Link from 'next/link';
import { createClient } from '../../../../lib/supabase/server';
import { num } from '../../../../lib/ui';
import { skorRenk, BLOK_AD, VERDICT } from '../../../../lib/ytScore';
import { manuelAlanlar } from '../actions';

export const dynamic = 'force-dynamic';

function Halka({ pct, baslik, alt }) {
  const [c, bg] = skorRenk(pct);
  return (
    <div style={{
      flex: '1 1 160px', background: bg, borderRadius: 10, padding: '14px 16px',
      border: `1px solid ${c}22`,
    }}>
      <p style={{ margin: 0, fontSize: 12, color: '#78716c' }}>{baslik}</p>
      <p style={{ margin: '4px 0 0', fontSize: 30, fontWeight: 700, color: c, lineHeight: 1 }}>
        {pct == null ? '—' : '%' + pct}
      </p>
      <p style={{ margin: '4px 0 0', fontSize: 11.5, color: '#78716c' }}>{alt}</p>
    </div>
  );
}

export default async function VideoDetay({ params }) {
  const { videoId } = await params;
  const supabase = createClient();

  const { data: video } = await supabase.from('yt_videos').select('*').eq('video_id', videoId).maybeSingle();
  if (!video) {
    return (
      <>
        <h1 className="h1">Video bulunamadı</h1>
        <p className="sub"><Link href="/sosyal/video-analiz">← Video analizine dön</Link></p>
      </>
    );
  }

  const { data: skorlar } = await supabase.from('yt_video_scores').select('*')
    .eq('video_id', videoId).order('scored_at', { ascending: false });
  const skor = (skorlar || [])[0];
  const { data: bulgular } = skor
    ? await supabase.from('yt_score_findings').select('*').eq('score_id', skor.id)
    : { data: [] };

  const gruplu = {};
  for (const b of bulgular || []) (gruplu[b.block] ||= []).push(b);

  // Düzeltme listesi: puan kaybı olan + somut önerisi olanlar
  const duzeltmeler = (bulgular || [])
    .filter((b) => b.fix_hint && b.points < b.points_max && b.points_max > 0)
    .sort((a, b) => (b.points_max - b.points) - (a.points_max - a.points));

  const inS = { padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, width: '100%' };

  return (
    <>
      <p className="sub" style={{ marginBottom: 6 }}>
        <Link href="/sosyal/video-analiz" style={{ color: '#2563eb', textDecoration: 'none' }}>← Video analizi</Link>
      </p>
      <h1 className="h1" style={{ fontSize: 21, lineHeight: 1.35 }}>{video.title}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        {(video.published_at || '').slice(0, 10)} · {video.duration_sec} sn ·{' '}
        {video.is_short ? 'Shorts' : 'Uzun form'} · {num(video.view_count)} izlenme ·{' '}
        {num(video.like_count)} beğeni · {num(video.comment_count)} yorum ·{' '}
        <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer"
          style={{ color: '#2563eb' }}>YouTube&apos;da aç ↗</a>
      </p>

      {!skor ? (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
            Bu video henüz puanlanmamış. <code>python backend/score_yt_videos.py</code> çalıştır.
          </p>
        </div>
      ) : (
        <>
          {!skor.ai_used && (
            <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <p style={{ margin: 0, fontSize: 13.5, color: '#92400e', lineHeight: 1.7 }}>
                ⚠ <b>Bu videoda AI değerlendirmesi çalışmadı.</b> Başlık merak-somutluk dengesi,
                thumbnail görseli, vaat tutarlılığı ve politika uyumu ölçülmedi — aşağıdaki yüzde
                yalnızca deterministik kriterlere dayanıyor. Kredi yüklendikten sonra{' '}
                <code>py backend/score_yt_videos.py aisiz</code> ile yeniden puanlanacak.
              </p>
            </div>
          )}

          {skor.risk_clickbait && (
            <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
              <p style={{ margin: 0, fontSize: 13.5, color: '#991b1b', lineHeight: 1.7 }}>
                ⚠ <b>Vaat tutarlılığı riski.</b> Başlık veya thumbnail&apos;deki bir vaat videoda
                karşılanmıyor olabilir. YouTube&apos;un &ldquo;egregious clickbait&rdquo; politikası:
                uyarı → 90 gün içinde tekrar = ihtar → 3 ihtar = kanal kapatma. Skordan bağımsız olarak
                öncelikle bu düzeltilmeli.
              </p>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Halka pct={skor.score_pct} baslik="YouTube skoru"
              alt={`${skor.score_raw}/${skor.score_max} ölçülebilen puan`} />
            <Halka pct={video.is_short ? null : skor.geo_pct} baslik="GEO skoru"
              alt={video.is_short ? 'Shorts — hesaplanmıyor' : `${skor.geo_raw}/${skor.geo_max} ölçülebilen puan`} />
            <div style={{ flex: '2 1 260px', background: '#fafaf9', borderRadius: 10, padding: '14px 16px' }}>
              <p style={{ margin: 0, fontSize: 12, color: '#78716c' }}>Değerlendirme</p>
              <p style={{ margin: '5px 0 0', fontSize: 13, color: '#44403c', lineHeight: 1.6 }}>
                {skor.ai_summary || 'AI özeti yok.'}
              </p>
            </div>
          </div>

          {duzeltmeler.length > 0 && (
            <div className="card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
              <h2 style={{ color: '#1e40af' }}>Düzeltme listesi · en çok puan kazandıranlar önce</h2>
              <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, color: '#1e3a8a', lineHeight: 1.8 }}>
                {duzeltmeler.map((b) => (
                  <li key={b.id}>
                    <b>{b.label}</b> (+{b.points_max - b.points} puan) — {b.fix_hint}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {Object.keys(BLOK_AD).filter((k) => gruplu[k]).map((blok) => {
            const liste = gruplu[blok];
            const alinan = liste.reduce((a, b) => a + b.points, 0);
            const azami = liste.reduce((a, b) => a + b.points_max, 0);
            return (
              <div className="card" key={blok}>
                <h2>{BLOK_AD[blok]}
                  <span style={{ fontSize: 13, fontWeight: 400, color: '#a8a29e', marginLeft: 8 }}>
                    {azami ? `${alinan}/${azami}` : 'ölçülemedi'}
                  </span>
                </h2>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <tbody>
                      {liste.map((b) => {
                        const [vad, vc, vbg] = VERDICT[b.verdict] || VERDICT.olculemedi;
                        return (
                          <tr key={b.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                            <td style={{ padding: '8px 0', width: '30%' }}>
                              <b style={{ fontSize: 13 }}>{b.label}</b>
                              {b.source !== 'kod' && (
                                <span style={{ fontSize: 10, color: '#a8a29e', marginLeft: 5 }}>
                                  {b.source === 'ai' ? 'AI' : 'elle'}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '8px 6px', width: 82 }}>
                              <span style={{
                                fontSize: 11, fontWeight: 600, padding: '2px 7px',
                                borderRadius: 5, background: vbg, color: vc,
                              }}>{vad}</span>
                            </td>
                            <td style={{ padding: '8px 6px', width: 46, textAlign: 'right', color: '#78716c' }}>
                              {b.points_max ? `${b.points}/${b.points_max}` : '—'}
                            </td>
                            <td style={{ padding: '8px 0', color: '#57534e' }}>
                              {b.reason}
                              {b.fix_hint && b.points < b.points_max && (
                                <div style={{ color: '#2563eb', fontSize: 12.5, marginTop: 3 }}>
                                  → {b.fix_hint}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </>
      )}

      <div className="card">
        <h2>Elle işaretlenecek alanlar</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          Bunlar YouTube Data API&apos;de yok. İşaretle → bir sonraki puanlamada hesaba katılır.
        </p>
        <form action={manuelAlanlar} style={{ display: 'grid', gap: 10, maxWidth: 560 }}>
          <input type="hidden" name="video_id" value={videoId} />
          {[
            ['has_end_screen', 'Bitiş ekranı var (ilgili videoya yönlendiriyor)', video.has_end_screen],
            ['has_card', 'Kart var (videonun ikinci yarısında)', video.has_card],
            ['has_spoken_cta', 'Videoda sözlü CTA var (sondan önce)', video.has_spoken_cta],
          ].map(([ad, etiket, deger]) => (
            <label key={ad} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <input type="checkbox" name={ad} defaultChecked={!!deger} />
              {etiket}
            </label>
          ))}
          <label style={{ fontSize: 13.5 }}>
            Sabitlenmiş yorum metni
            <textarea name="pinned_comment" rows={2} defaultValue={video.pinned_comment || ''}
              placeholder="Tartışma sorusu içeren sabitlenmiş yorum" style={{ ...inS, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13.5 }}>
            Not
            <input name="manual_note" defaultValue={video.manual_note || ''} style={{ ...inS, marginTop: 4 }} />
          </label>
          <button type="submit" style={{
            padding: '7px 16px', borderRadius: 7, border: 'none', background: '#2563eb',
            color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer', justifySelf: 'start',
          }}>Kaydet</button>
        </form>
      </div>

      {(skorlar || []).length > 1 && (
        <div className="card" style={{ background: '#fafaf9' }}>
          <h2>Skor geçmişi</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <tbody>
              {skorlar.map((s) => (
                <tr key={s.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0', color: '#78716c' }}>
                    {(s.scored_at || '').slice(0, 16).replace('T', ' ')}
                  </td>
                  <td style={{ color: '#a8a29e', fontSize: 12 }}>{s.run_type}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: skorRenk(s.score_pct)[0] }}>
                    %{s.score_pct}
                  </td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>
                    GEO {s.geo_pct == null ? '—' : '%' + s.geo_pct}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
