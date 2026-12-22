import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const n = (x) => Number(x || 0).toLocaleString('tr-TR');
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

// Gerçek huni görseli: her aşama, üst genişliği kendi payı — alt genişliği bir sonraki
// aşamanın payı olan bir yamuk (trapez). Genişlikler değerlerle DOĞRU ORANTILI; yalnız
// görünürlük için %1.2'lik bir taban var (yoksa %0.5'lik aşama tamamen kaybolur).
// darEsik: bu oranın altındaki geçiş "dar boğaz" işaretlenir. Kanala göre değişir —
// organik aramada %2 CTR normaldir, sepete eklemede %10 düşüktür.
function Funnel({ stages, color, darEsik = 20 }) {
  const top = stages[0]?.value || 1;
  const W = 100, H = 56, BOSLUK = 5, TABAN = 1.2;
  const gen = (v) => Math.max(TABAN, (v / top) * W);
  const yuk = stages.length * H;
  const adim = stages.length > 1 ? 0.55 / (stages.length - 1) : 0;

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <svg viewBox={`0 0 ${W} ${yuk}`} preserveAspectRatio="none" aria-hidden="true"
           style={{ width: '40%', minWidth: 96, maxWidth: 260, height: yuk, flexShrink: 0, overflow: 'visible' }}>
        {stages.map((s, i) => {
          const ust = gen(s.value);
          const alt = i < stages.length - 1 ? gen(stages[i + 1].value) : ust;
          const y = i * H, h = H - BOSLUK;
          const pts = [
            `${(W - ust) / 2},${y}`, `${(W + ust) / 2},${y}`,
            `${(W + alt) / 2},${y + h}`, `${(W - alt) / 2},${y + h}`,
          ].join(' ');
          return <polygon key={i} points={pts} fill={color} opacity={0.4 + i * adim} />;
        })}
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        {stages.map((s, i) => {
          const prev = i > 0 ? stages[i - 1].value : null;
          const step = prev != null ? pct(s.value, prev) : null;
          const dar = step != null && step < darEsik;
          return (
            <div key={i} style={{ height: H, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              {/* Geçiş rozeti etiketin ÖNÜNDE: "bu aşamaya önceki aşamadan %X geldi" okunuşu net olsun */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {step != null && (
                  <span style={{ flexShrink: 0, fontSize: 10.5, fontWeight: 700, borderRadius: 5, padding: '1px 5px',
                                 color: dar ? '#dc2626' : '#57534e', background: dar ? '#fef2f2' : '#f5f5f4' }}>
                    ↓ %{step}
                  </span>
                )}
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: '#1c1917', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</span>
                <b style={{ fontSize: 17, fontWeight: 700, color: '#1c1917' }}>{n(s.value)}</b>
              </div>
              {(dar || s.sub) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, minWidth: 0 }}>
                  {dar && <span style={{ flexShrink: 0, fontSize: 10.5, fontWeight: 600, color: '#dc2626' }}>dar boğaz</span>}
                  {s.sub && <span style={{ fontSize: 11, color: '#a8a29e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.sub}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default async function FunnelPage() {
  const supabase = createClient();
  // ga_overview'da 28g ve 90g olmak üzere iki satır var — dönemi açıkça seç (maybeSingle tek başına hata verir).
  const [{ data: ga }, { data: gsc }, { data: steps }, { data: prods }, { data: tySum }] = await Promise.all([
    supabase.from('ga_overview').select('sessions,engaged_sessions,transactions,revenue,engagement_rate,period').eq('period', '28d').maybeSingle(),
    supabase.from('gsc_overview').select('impressions,clicks,ctr,position,period_start,period_end').maybeSingle(),
    supabase.from('ga_breakdown').select('label,rank,cnt').eq('section', 'funnel').order('rank'),
    supabase.from('products').select('title,ty_views,ty_add_to_cart,ty_gross_orders,ty_conversion_rate').not('ty_views', 'is', null),
    supabase.from('ty_summary').select('orders_created,orders_picking,orders_shipped,orders_delivered,orders_returned,orders_cancelled,window_days').maybeSingle(),
  ]);

  // GA4 e-ticaret hunisi (gerçek olay sayıları)
  const ecom = (steps || []).map((s) => ({ label: s.label, value: Number(s.cnt || 0) })).filter((s) => s.value > 0);
  const ecomTop = ecom[0]?.value || 0;
  const ecomEnd = ecom.length ? ecom[ecom.length - 1].value : 0;
  // en dar geçiş (ilk aşamadan sonraki adımlar arasında)
  let darbogaz = null;
  for (let i = 1; i < ecom.length; i++) {
    const oran = pct(ecom[i].value, ecom[i - 1].value);
    if (!darbogaz || oran < darbogaz.oran) darbogaz = { oran, from: ecom[i - 1].label, to: ecom[i].label };
  }

  // Trendyol ürün hunisi (Favori & Görüntülenme raporundan; elle yüklenir)
  const tyRows = prods || [];
  const tyViews = tyRows.reduce((s, p) => s + (p.ty_views || 0), 0);
  const tyCart = tyRows.reduce((s, p) => s + (p.ty_add_to_cart || 0), 0);
  const tyOrders = tyRows.reduce((s, p) => s + (p.ty_gross_orders || 0), 0);
  const tyConv = pct(tyOrders, tyViews);
  const leaky = tyRows.filter((p) => p.ty_views >= 500 && p.ty_conversion_rate != null && p.ty_conversion_rate < 1.5)
    .sort((a, b) => b.ty_views - a.ty_views).slice(0, 8);

  // Site içi dönüşüm (GA4)
  const gaConv = pct(ga?.transactions || 0, ga?.sessions || 0);
  const aov = ga?.transactions ? Math.round((ga.revenue || 0) / ga.transactions) : 0;

  // Sipariş durumu — bunlar ANLIK durum sayıları (kohort değil), huni olarak gösterilmez
  const durumlar = tySum ? [
    { label: 'Paketlenecek', value: tySum.orders_created || 0, color: '#dc2626' },
    { label: 'Hazırlanıyor', value: tySum.orders_picking || 0, color: '#d97706' },
    { label: 'Kargoda', value: tySum.orders_shipped || 0, color: '#2563eb' },
    { label: 'Teslim edildi', value: tySum.orders_delivered || 0, color: '#16a34a' },
    { label: 'İade', value: tySum.orders_returned || 0, color: '#a8a29e' },
  ].filter((d) => d.value > 0) : [];
  const durumToplam = durumlar.reduce((s, d) => s + d.value, 0);
  const iadeOran = tySum?.orders_delivered ? pct(tySum.orders_returned || 0, tySum.orders_delivered) : null;

  const Card = ({ children, ...p }) => <div className="card" {...p}>{children}</div>;

  return (
    <>
      <h1 className="h1">Dönüşüm Hunisi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Ziyaretçiden satışa giden yolun her aşaması ve nerede müşteri kaybettiğimiz. Aşamalar farklı kaynaklardan geldiği için her huni kendi dönemini gösterir.</p>

      {ecom.length >= 2 && (
        <div className="card">
          <h2>🛍️ E-ticaret hunisi · GA4 (gerçek olaylar)</h2>
          <p className="sub" style={{ margin: '0 0 12px' }}>mineaderm.com · son 90 gün · ürün görüntülemeden satın almaya her adım</p>
          <Funnel color="#2563eb" stages={ecom.map((s, i) => ({
            ...s,
            sub: i === ecom.length - 1 && ecomTop ? `görüntülemenin %${pct(ecomEnd, ecomTop)}'si` : null,
          }))} />
          {darbogaz && (
            <p style={{ margin: '12px 0 0', fontSize: 13.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 11px' }}>
              🔎 <b>En dar geçiş: {darbogaz.from} → {darbogaz.to} (%{darbogaz.oran}).</b> Huninin en çok müşteri kaybettiği adım burası — iyileştirme çalışmasının ilk hedefi olmalı.
            </p>
          )}
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#57534e' }}>
            Ürün görüntülemeden satın almaya uçtan uca dönüşüm: <b style={{ color: pct(ecomEnd, ecomTop) < 2 ? '#dc2626' : '#16a34a' }}>%{pct(ecomEnd, ecomTop)}</b>.
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14, alignItems: 'start' }}>

        {/* Site içi dönüşüm — GA4 */}
        {ga?.sessions ? (
          <Card>
            <h2>🛒 Site içi dönüşüm · GA4</h2>
            <p className="sub" style={{ margin: '0 0 12px' }}>mineaderm.com · son 28 gün</p>
            <Funnel color="#0d9488" stages={[
              { label: 'Oturum', value: ga.sessions },
              { label: 'Etkileşimli oturum', value: ga.engaged_sessions, sub: `%${ga.engagement_rate} etkileşim` },
              { label: 'Satın alma', value: ga.transactions, sub: `${tl(ga.revenue)} · sepet ort. ${tl(aov)}` },
            ]} />
            <p style={{ margin: '12px 0 0', fontSize: 13, color: '#57534e' }}>Oturumdan satın almaya dönüşüm: <b style={{ color: gaConv < 1.5 ? '#dc2626' : '#16a34a' }}>%{gaConv}</b> (e-ticaret ort. %1.5–2.5).</p>
          </Card>
        ) : null}

        {/* Organik arama — GSC */}
        {gsc?.impressions ? (
          <Card>
            <h2>🔍 Organik arama · Google</h2>
            <p className="sub" style={{ margin: '0 0 12px' }}>Search Console · {gsc.period_start} → {gsc.period_end}</p>
            {/* CTR eşiği düşük: aramada %2–3 tıklama oranı normaldir, dar boğaz sayılmaz */}
            <Funnel color="#0891b2" darEsik={1.5} stages={[
              { label: 'Google’da gösterim', value: gsc.impressions },
              { label: 'Siteye tıklama', value: gsc.clicks, sub: `CTR %${gsc.ctr} · ort. pozisyon ${gsc.position}` },
            ]} />
            <p style={{ margin: '12px 0 0', fontSize: 13, color: '#57534e' }}>Ortalama pozisyon <b>{gsc.position}</b> — ilk sayfa sınırında. Pozisyonu ilk 3–5’e taşımak tıklamayı katlar.</p>
          </Card>
        ) : null}

        {/* Trendyol ürün hunisi */}
        <Card>
          <h2>🟠 Trendyol ürün hunisi</h2>
          {tyViews > 0 ? (
            <>
              <p className="sub" style={{ margin: '0 0 12px' }}>{tyRows.length} ürün · Favori &amp; Görüntülenme raporu</p>
              <Funnel color="#ea580c" stages={[
                { label: 'Ürün görüntülenme', value: tyViews },
                ...(tyCart > 0 ? [{ label: 'Sepete ekleme', value: tyCart }] : []),
                { label: 'Sipariş', value: tyOrders, sub: `%${tyConv} dönüşüm` },
              ]} />
              <p style={{ margin: '12px 0 0', fontSize: 13, color: '#57534e' }}>Ağırlıklı dönüşüm <b>%{tyConv}</b>. Asıl kazanım <b>sızıntı ürünleri</b> düzeltmekte.</p>
            </>
          ) : (
            <>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#57534e' }}>
                Trendyol görüntülenme ve dönüşüm verisi API’de yok — yalnız satıcı panelindeki <b>Favori &amp; Görüntülenme</b> raporunda var.
              </p>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#78716c' }}>
                Raporu Trendyol panelinden indirip <a href="/favori-rapor" style={{ color: '#ea580c', fontWeight: 600 }}>Favori raporu sayfasından</a> yükle — bu huni ve sızıntı ürün listesi otomatik dolar.
              </p>
            </>
          )}
        </Card>

        {/* Sipariş durumu — anlık dağılım (huni DEĞİL) */}
        {durumlar.length > 0 && (
          <Card>
            <h2>📦 Sipariş durumu · Trendyol</h2>
            <p className="sub" style={{ margin: '0 0 12px' }}>Son {tySum.window_days || 14} günün paketleri · <b>anlık durum dağılımı</b> (huni değil — aynı siparişler süreç boyunca ilerler)</p>
            <div style={{ display: 'flex', height: 26, borderRadius: 8, overflow: 'hidden', marginBottom: 10 }}>
              {durumlar.map((d) => (
                <div key={d.label} title={`${d.label}: ${n(d.value)}`}
                     style={{ width: `${pct(d.value, durumToplam)}%`, background: d.color }} />
              ))}
            </div>
            {durumlar.map((d) => (
              <div key={d.label} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', fontSize: 13 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flexShrink: 0 }} />
                <span style={{ flex: 1, color: '#44403c' }}>{d.label}</span>
                <span style={{ fontWeight: 600 }}>{n(d.value)}</span>
                <span style={{ color: '#a8a29e', width: 48, textAlign: 'right' }}>%{pct(d.value, durumToplam)}</span>
              </div>
            ))}
            {tySum.orders_created > 0 && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: '#dc2626' }}>
                ⚠ <b>{n(tySum.orders_created)} paket &quot;Paketlenecek&quot;</b> durumda bekliyor — geciken kargo satıcı puanını düşürür.
              </p>
            )}
            {iadeOran != null && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#57534e' }}>İade oranı: teslim edilenlerin <b>%{iadeOran}</b>’si.</p>}
          </Card>
        )}
      </div>

      {/* Sızıntı ürünler */}
      {leaky.length > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <h2 style={{ color: '#92400e' }}>💧 Huni sızıntısı: çok görüntülenip az satan ürünler</h2>
          <p className="sub" style={{ margin: '0 0 10px' }}>Trafik geliyor ama satışa dönmüyor (görüntülenme ≥ 500, dönüşüm &lt; %1.5). En yüksek kayıp bunlarda.</p>
          {leaky.map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: '1px solid #fef3c7' }}>
              <span style={{ flex: 1, fontSize: 13.5, color: '#1c1917' }}>{p.title}</span>
              <span style={{ fontSize: 12.5, color: '#78716c' }}>{n(p.ty_views)} görüntülenme</span>
              <span className="chip" style={{ background: '#fef2f2', color: '#dc2626' }}>%{p.ty_conversion_rate} dönüşüm</span>
            </div>
          ))}
          <a href="/favori-rapor" style={{ display: 'inline-block', marginTop: 10, color: '#d97706', fontWeight: 600, fontSize: 13.5 }}>Favori &amp; Görüntülenme raporu →</a>
        </div>
      )}

      {/* Analiz & öneriler */}
      <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
        <h2 style={{ color: '#5b21b6' }}>🧠 Huni analizi ve öneriler</h2>
        <ol style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 13.5, color: '#44403c', lineHeight: 1.7 }}>
          {darbogaz ? (
            <li><b>En büyük kayıp: {darbogaz.from} → {darbogaz.to} (%{darbogaz.oran} geçiş).</b> {darbogaz.to === 'Sepete ekleme'
              ? 'Ürün sayfası ikna etmiyor: ilk görsel, fayda odaklı açıklama, yorum sayısı ve stok/kargo bilgisi öne çıkarılmalı.'
              : 'Ödeme akışında sürtünme var: adım sayısını azalt, kargo ücretini erken göster, misafir alışverişi ve cüzdan/kapıda ödeme seçeneklerini kontrol et.'}</li>
          ) : null}
          {ga?.sessions ? (
            <li><b>Site içi dönüşüm %{gaConv}</b> (etkileşim %{ga.engagement_rate}). Sepet/ödeme adımını sadeleştir, güven unsurlarını (yorum, iade kolaylığı, güvenli ödeme rozeti) ürün sayfasında öne çıkar, terk edilen sepet e-postası kur — abone listesi hazır.</li>
          ) : null}
          {gsc?.impressions ? (
            <li><b>Organik arama: {n(gsc.impressions)} gösterim, %{gsc.ctr} CTR, ortalama pozisyon {gsc.position}.</b> Huninin en tepesi güçlü ama tıklamaya dönüşümü düşük — başlık/meta iyileştirmesi ve ilk sayfa sınırındaki kelimelerde içerik güçlendirmesi en hızlı kazanç. Kelime listesi: <a href="/kelime" style={{ color: '#7c3aed' }}>Kelime Fırsatları</a>.</li>
          ) : null}
          {tyViews === 0 ? (
            <li><b>Trendyol hunisi eksik:</b> görüntülenme/dönüşüm verisi API’de gelmiyor. Satıcı panelinden Favori &amp; Görüntülenme raporunu aylık indirip yükle — pazaryeri sızıntısı ancak böyle görünür.</li>
          ) : (
            <li><b>Trendyol dönüşümü %{tyConv}</b>; asıl kazanım {leaky.length} sızıntı üründe. Fiyat/buybox, ilk görsel, başlık ve yorum sayısını iyileştir — aynı trafikten daha çok satış çıkar.</li>
          )}
          <li><b>Kanallar arası:</b> mevcut trafiği dönüştürmek yeni trafik satın almaktan ucuz. Sıra: (1) en dar geçişi düzelt, (2) sızıntı ürünleri onar, (3) sonra reklam bütçesini artır.</li>
        </ol>
        <p className="sub" style={{ margin: '10px 0 0', fontSize: 12 }}>Not: Huniler farklı dönem ve kaynaklardan (GA4 e-ticaret 90g, GA4 genel 28g, Search Console 12 ay, Trendyol dönemsel) — oranlar kanal içinde karşılaştırılmalı, huniler arası değil.</p>
      </div>
    </>
  );
}
