import { createClient } from '../../lib/supabase/server';
import { num, tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

// --- yardimcilar ---
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const ymLabel = (ym) => `${AY[+ym.slice(4, 6) - 1]} ${ym.slice(2, 4)}`;
const sure = (s) => {
  s = Math.round(Number(s) || 0);
  const d = Math.floor(s / 60), sn = s % 60;
  return d > 0 ? `${d}dk ${sn}sn` : `${sn}sn`;
};
const pct = (a, b) => (b ? (Number(a) / Number(b)) * 100 : 0);

// Akademi tarzi "ne anlama geliyor" notu
function Not({ children }) {
  return (
    <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#78716c', lineHeight: 1.55,
      borderLeft: '3px solid #e7e5e4', paddingLeft: 10 }}>{children}</p>
  );
}

export default async function Analytics() {
  const supabase = createClient();
  const [ov, trend, bd, channels, meta] = await Promise.all([
    supabase.from('ga_overview').select('*'),
    supabase.from('ga_trend').select('*').order('ym', { ascending: true }),
    supabase.from('ga_breakdown').select('*'),
    supabase.from('ga_channels').select('*').order('rank', { ascending: true }),
    supabase.from('app_meta').select('value').eq('key', 'ga_report_synced_at').maybeSingle(),
  ]);

  const O = Object.fromEntries((ov.data || []).map((r) => [r.period, r]));
  const o = O['90d'] || {};
  const o28 = O['28d'] || {};
  const rows = trend.data || [];
  const B = (section) => (bd.data || []).filter((r) => r.section === section);
  const devices = B('device');
  const cities = B('city');
  const audience = B('audience');
  const pages = B('page');
  const funnel = B('funnel').sort((a, b) => a.rank - b.rank);
  const products = B('product');
  const ch = channels.data || [];
  const syncedAt = meta.data?.value
    ? new Date(meta.data.value).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
    : null;
  const site = (process.env.SITE_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, '') || 'mineaderm.com';

  // Turetilenler
  const convRate = pct(o.transactions, o.sessions);
  const totalDevSess = devices.reduce((s, d) => s + Number(d.sessions || 0), 0);
  const mobile = devices.find((d) => d.label === 'Mobil');
  const desktop = devices.find((d) => d.label === 'Masaüstü');
  const mobilePct = pct(mobile?.sessions, totalDevSess);
  const mobConv = pct(mobile?.transactions, mobile?.sessions);
  const deskConv = pct(desktop?.transactions, desktop?.sessions);
  const newA = audience.find((a) => a.label === 'Yeni ziyaretçi');
  const retA = audience.find((a) => a.label === 'Geri dönen ziyaretçi');
  const newConv = pct(newA?.transactions, newA?.sessions);
  const retConv = pct(retA?.transactions, retA?.sessions);

  const maxRev = Math.max(...rows.map((r) => Number(r.revenue || 0)), 1);
  const maxSess = Math.max(...rows.map((r) => Number(r.sessions || 0)), 1);
  const chTotal = ch.reduce((s, c) => s + Number(c.sessions || 0), 0);
  const maxChRev = Math.max(...ch.map((c) => Number(c.revenue || 0)), 1);

  // Huni: her adimin bir ust adima gore gecis orani
  const fmax = funnel.length ? Number(funnel[0].cnt || 0) : 0;

  // Otomatik icgorüler (akademi: "olcumden aksiyona")
  const insights = [];
  if (deskConv > mobConv * 1.25 && mobilePct >= 60)
    insights.push({ sev: 'warning', t: 'Mobil trafik yüksek ama daha az dönüşüyor',
      d: `Oturumların %${mobilePct.toFixed(0)}'i mobil, ancak mobil dönüşüm %${mobConv.toFixed(2)} — masaüstünün (%${deskConv.toFixed(2)}) altında. Mobil ürün sayfası, sepet ve ödeme akışını hızlandırmak en yüksek getirili iş.` });
  if (retA && newA && retConv > newConv * 1.5)
    insights.push({ sev: 'good', t: 'Geri dönen müşteriler çok daha kârlı',
      d: `Geri dönen ziyaretçiler %${retConv.toFixed(2)} oranında satın alıyor — yeni ziyaretçilerin (%${newConv.toFixed(2)}) ~${(retConv / (newConv || 1)).toFixed(1)} katı. E-posta/SMS ve sadakatle geri dönüşü artırmak doğrudan gelire yazıyor.` });
  if (funnel.length >= 2) {
    const view = Number(funnel[0].cnt || 0), cart = Number(funnel[1].cnt || 0);
    const r1 = pct(cart, view);
    if (r1 < 20 && view > 0)
      insights.push({ sev: 'warning', t: 'Ürün → sepet adımında büyük kayıp',
        d: `Ürünü görüntüleyenlerin yalnız %${r1.toFixed(1)}'i sepete ekliyor (${num(view)} → ${num(cart)}). Fiyat/kargo netliği, stok ve "sepete ekle" görünürlüğü bu adımı doğrudan etkiler.` });
  }

  const Tile = ({ l, v, sub, color }) => (
    <div className="mc"><p className="l">{l}</p><p className="v" style={color ? { color } : undefined}>{v}</p>
      {sub && <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{sub}</p>}</div>
  );

  return (
    <>
      <h1 className="h1">Google Analytics</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        {site} · Google Analytics 4. Google Analytics Akademisi çerçevesinde:
        <b> Genel Bakış → Kazanım → Etkileşim → Kitle → Para Kazanma</b>. Aksi belirtilmedikçe <b>son 90 gün</b>.
        {syncedAt ? ` Son güncelleme: ${syncedAt}. ` : ' '}Veri salt-okunur çekilir, haftalık tazelenir.
      </p>

      {!ov.data?.length && (
        <div className="card"><p className="sub">GA4 rapor verisi henüz yok — haftalık senkron (sync_ga4_report.py) ilk çalışmasında dolacak.</p></div>
      )}

      {/* 0) Otomatik icgorüler */}
      {insights.length > 0 && (
        <div className="card">
          <h2>Öne çıkanlar · ölçümden aksiyona</h2>
          {insights.map((i, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: idx < insights.length - 1 ? '1px solid #f5f5f4' : 'none' }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap',
                background: i.sev === 'good' ? '#f0fdf4' : '#fffbeb', color: i.sev === 'good' ? '#16a34a' : '#d97706' }}>
                {i.sev === 'good' ? 'Fırsat' : 'Dikkat'}</span>
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{i.t}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{i.d}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1) GENEL BAKIS */}
      <div className="card">
        <h2>1 · Genel Bakış</h2>
        <Not>
          İşin sağlığının özeti. <b>Kullanıcı</b> siteyi ziyaret eden kişi sayısı; <b>oturum</b> ise
          ziyaret sayısı. <b>Etkileşim oranı</b>, gerçekten ilgilenen (kaydıran, tıklayan, ≥10 sn kalan)
          oturumların payıdır — yüksekse içerik ilgi çekiyor. <b>Dönüşüm oranı</b>, oturumların yüzde kaçının
          siparişe döndüğüdür; e-ticaretin en kritik ölçüsü.
        </Not>
        <div className="metrics">
          <Tile l="Kullanıcı (90g)" v={num(o.users)} sub={`son 28g: ${num(o28.users)}`} />
          <Tile l="Yeni kullanıcı" v={`%${pct(o.new_users, o.users).toFixed(0)}`} sub={`${num(o.new_users)} kişi`} />
          <Tile l="Oturum" v={num(o.sessions)} sub={`ort. ${sure(o.avg_session_sec)}`} />
          <Tile l="Etkileşim oranı" v={`%${Number(o.engagement_rate || 0).toFixed(0)}`} sub={`${num(o.engaged_sessions)} etkileşimli`} />
          <Tile l="Dönüşüm oranı" v={`%${convRate.toFixed(2)}`} color={convRate >= 1.5 ? '#16a34a' : convRate >= 1 ? '#d97706' : '#dc2626'} sub="oturum → sipariş" />
          <Tile l="Sipariş" v={num(o.transactions)} sub={`${num(o.purchases)} satın alma`} />
          <Tile l="Gelir (90g)" v={tl(o.revenue)} sub={`son 28g: ${tl(o28.revenue)}`} />
          <Tile l="Sepet ort." v={o.transactions ? tl(Math.round(Number(o.revenue) / Number(o.transactions))) : '—'} sub="gelir ÷ sipariş" />
        </div>
      </div>

      {/* 2) BUYUME TRENDI */}
      {rows.length > 0 && (
        <div className="card">
          <h2>Büyüme trendi · son 12 ay</h2>
          <Not>
            Aylık <b>gelir</b> (çubuk) ve <b>oturum</b> (nokta) birlikte. Trendi tek bir ayın gürültüsünden
            değil, yönden okuyun: çubuklar yükseliyorsa büyüyorsunuz. Oturum artarken gelir aynı kalıyorsa
            dönüşüm veya fiyatta; gelir artarken oturum düşüyorsa daha nitelikli trafik geliyor demektir.
          </Not>
          <TrendChart rows={rows} maxRev={maxRev} maxSess={maxSess} ymLabel={ymLabel} />
          <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 12, color: '#78716c' }}>
            <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#2563eb', marginRight: 5 }} />Gelir (₺)</span>
            <span><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 9, background: '#f97316', marginRight: 5 }} />Oturum</span>
          </div>
        </div>
      )}

      {/* 3) KAZANIM */}
      {ch.length > 0 && (
        <div className="card">
          <h2>2 · Kazanım · ziyaretçiler nereden geliyor?</h2>
          <Not>
            Her kanal bir trafik kaynağıdır: <b>Organik arama</b> (Google'da bulunma), <b>Doğrudan</b>
            (adresi bilenler), <b>Organik sosyal</b>, <b>ücretli</b> kanallar ve <b>referans</b>. Kanalları
            yalnız trafiğe göre değil <b>gelire</b> göre değerlendirin — çok ziyaretçi getirip az satan bir
            kanal, az ziyaretçiyle çok satandan daha zayıftır.
          </Not>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kanal</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Oturum</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Pay</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Sipariş</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Gelir</th>
              <th style={{ fontWeight: 400, width: 90 }}></th>
            </tr></thead>
            <tbody>
              {ch.slice(0, 10).map((c) => (
                <tr key={c.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>{c.channel}</td>
                  <td style={{ textAlign: 'right' }}>{num(c.sessions)}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>%{pct(c.sessions, chTotal).toFixed(0)}</td>
                  <td style={{ textAlign: 'right' }}>{num(c.purchases)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{tl(c.revenue)}</td>
                  <td>
                    <div style={{ height: 6, borderRadius: 3, background: '#f5f5f4' }}>
                      <div style={{ width: `${Math.round(pct(c.revenue, maxChRev))}%`, height: 6, borderRadius: 3, background: '#2563eb' }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 4) ETKILESIM */}
      {pages.length > 0 && (
        <div className="card">
          <h2>3 · Etkileşim · en çok ilgi gören sayfalar</h2>
          <Not>
            Ziyaretçilerin zamanını nerede geçirdiği. <b>Görüntülenme</b> sayfanın kaç kez açıldığı;
            <b> kullanıcı başına süre</b> ilgi yoğunluğunu gösterir. Çok görüntülenen ama süresi düşük bir
            sayfa "gelip gidiliyor" demektir; yüksek süre içerik/ürünün tuttuğunu gösterir.
          </Not>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Sayfa</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntülenme</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Kullanıcı</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Kişi başı süre</th>
            </tr></thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.label} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', fontSize: 12, maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{num(p.views)}</td>
                  <td style={{ textAlign: 'right' }}>{num(p.users)}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{sure(Number(p.engagement_sec) / Math.max(Number(p.users), 1))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5) KITLE */}
      {(devices.length > 0 || audience.length > 0 || cities.length > 0) && (
        <div className="card">
          <h2>4 · Kitle · kim ziyaret ediyor?</h2>
          <Not>
            Ziyaretçinin <b>cihazı</b>, <b>yeni mi geri dönen mi</b> olduğu ve <b>nereden</b> bağlandığı.
            Bu üçü, hangi kitleye nasıl konuşacağınızı belirler: mobil ağırlıklıysanız mobil deneyim,
            geri dönen ağırlıklıysanız sadakat, belirli şehirler öndeyse bölgesel kampanya öne çıkar.
          </Not>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 18 }}>
            {/* Cihaz */}
            {devices.length > 0 && (
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color: '#78716c', margin: '0 0 8px' }}>Cihaz — oturum & dönüşüm</p>
                {devices.map((d) => {
                  const conv = pct(d.transactions, d.sessions);
                  return (
                    <div key={d.label} style={{ marginBottom: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <span>{d.label}</span>
                        <span><b>%{pct(d.sessions, totalDevSess).toFixed(0)}</b> · dönş. %{conv.toFixed(2)}</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 3, background: '#f5f5f4', marginTop: 3 }}>
                        <div style={{ width: `${pct(d.sessions, totalDevSess).toFixed(0)}%`, height: 6, borderRadius: 3, background: '#2563eb' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Yeni / geri donen */}
            {audience.length > 0 && (
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color: '#78716c', margin: '0 0 8px' }}>Yeni & geri dönen</p>
                {audience.map((a) => (
                  <div key={a.label} style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>{a.label}</span><b>{num(a.users)} kişi</b>
                    </div>
                    <div style={{ fontSize: 12, color: '#78716c' }}>
                      {tl(a.revenue)} · dönş. <b style={{ color: pct(a.transactions, a.sessions) >= 3 ? '#16a34a' : '#57534e' }}>%{pct(a.transactions, a.sessions).toFixed(2)}</b>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Sehirler */}
            {cities.length > 0 && (
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color: '#78716c', margin: '0 0 8px' }}>En çok ziyaret eden şehirler</p>
                {cities.slice(0, 6).map((c) => (
                  <div key={c.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '3px 0' }}>
                    <span>{c.label === '(not set)' ? 'Bilinmiyor' : c.label}</span>
                    <span style={{ color: '#78716c' }}>{num(c.sessions)} otr · {tl(c.revenue)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6) PARA KAZANMA */}
      {(funnel.length > 0 || products.length > 0) && (
        <div className="card">
          <h2>5 · Para Kazanma · e-ticaret hunisi</h2>
          <Not>
            Satın alma yolculuğunun her adımı. Ziyaretçi <b>ürünü görüntüler → sepete ekler → ödemeye
            başlar → satın alır</b>. Adımlar arası düşüş normaldir; ama bir adımdaki <b>büyük</b> kayıp o
            noktada bir engel (fiyat, kargo, stok, karmaşık ödeme) olduğunu söyler. En büyük düşüşü olan
            adımı düzeltmek en yüksek getiriyi verir.
          </Not>
          {funnel.length > 0 && (
            <div style={{ marginBottom: 6 }}>
              {funnel.map((f, i) => {
                const c = Number(f.cnt || 0);
                const w = fmax ? (c / fmax) * 100 : 0;
                const prev = i > 0 ? Number(funnel[i - 1].cnt || 0) : null;
                const step = prev ? pct(c, prev) : null;
                const bigDrop = step != null && step < 25;
                return (
                  <div key={f.label} style={{ marginBottom: 9 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                      <span>{i + 1}. {f.label}</span>
                      <span>
                        <b>{num(c)}</b>
                        {step != null && <span style={{ marginLeft: 8, fontSize: 12, color: bigDrop ? '#dc2626' : '#16a34a' }}>
                          bir önceki adımın %{step.toFixed(1)}'i</span>}
                      </span>
                    </div>
                    <div style={{ height: 22, borderRadius: 5, background: '#f5f5f4', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(w, 1.5)}%`, height: 22, borderRadius: 5,
                        background: `linear-gradient(90deg,#1d4ed8,#3b82f6)` }} />
                    </div>
                  </div>
                );
              })}
              <p style={{ fontSize: 12, color: '#78716c', margin: '8px 0 0' }}>
                Genel satın alma oranı (ürünü görüntüleyenden siparişe): <b>%{funnel.length >= 5 ? pct(funnel[4].cnt, funnel[0].cnt).toFixed(2) : '—'}</b>.
              </p>
            </div>
          )}

          {products.length > 0 && (
            <>
              <p style={{ fontSize: 12, fontWeight: 600, color: '#78716c', margin: '14px 0 8px' }}>En çok gelir getiren ürünler (90g)</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                  <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Satış adedi</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntüleme</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntüleme→satış</th>
                  <th style={{ fontWeight: 400, textAlign: 'right' }}>Gelir</th>
                </tr></thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.label} style={{ borderTop: '1px solid #f5f5f4' }}>
                      <td style={{ padding: '7px 0', fontSize: 12, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</td>
                      <td style={{ textAlign: 'right' }}>{num(p.transactions)}</td>
                      <td style={{ textAlign: 'right', color: '#78716c' }}>{num(p.views)}</td>
                      <td style={{ textAlign: 'right', color: '#78716c' }}>%{pct(p.transactions, p.views).toFixed(1)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{tl(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      <p className="sub" style={{ marginTop: 4 }}>
        Kaynak: Google Analytics 4 (Data API, servis hesabı). Kanal geliri ayrıca <a href="/kanallar" style={{ color: '#2563eb' }}>Kanal geliri</a>,
        davranış (öfke/ölü tıklama) <a href="/web" style={{ color: '#2563eb' }}>Web analitiği</a> (Clarity) sayfasında.
      </p>
    </>
  );
}

// Aylik trend: gelir cubuk + oturum nokta (tek eksen kurali icin iki ayri olcek, ayri gorsel dil)
function TrendChart({ rows, maxRev, maxSess, ymLabel }) {
  const W = 720, H = 200, PAD = 28, n = rows.length;
  const bw = (W - PAD * 2) / n;
  const bx = (i) => PAD + i * bw + bw * 0.18;
  const barW = bw * 0.64;
  const ry = (v) => H - PAD - (Number(v) / maxRev) * (H - PAD * 2);
  const sy = (v) => H - PAD - (Number(v) / maxSess) * (H - PAD * 2);
  const pts = rows.map((r, i) => `${bx(i) + barW / 2},${sy(r.sessions)}`).join(' ');
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 560, display: 'block' }} role="img" aria-label="Aylık gelir ve oturum trendi">
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#e1e0d9" />
        {rows.map((r, i) => (
          <g key={r.ym}>
            <rect x={bx(i)} y={ry(r.revenue)} width={barW} height={H - PAD - ry(r.revenue)} rx="3" fill="#2563eb">
              <title>{`${ymLabel(r.ym)} · ${Number(r.revenue).toLocaleString('tr-TR')}₺ · ${Number(r.sessions).toLocaleString('tr-TR')} oturum · ${r.transactions} sipariş`}</title>
            </rect>
            <text x={bx(i) + barW / 2} y={H - PAD + 12} textAnchor="middle" fontSize="9.5" fill="#898781">{ymLabel(r.ym)}</text>
          </g>
        ))}
        <polyline points={pts} fill="none" stroke="#f97316" strokeWidth="2" />
        {rows.map((r, i) => (
          <circle key={r.ym} cx={bx(i) + barW / 2} cy={sy(r.sessions)} r="3.2" fill="#f97316" stroke="#fff" strokeWidth="1" />
        ))}
      </svg>
    </div>
  );
}
