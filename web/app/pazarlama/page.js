import { createClient } from '../../lib/supabase/server';
import { tl } from '../../lib/ui';
import { addEvent } from './actions';
import Chart from './Chart';
import EventRow from './EventRow';
import ImpactTable from './ImpactTable';
import EventChannelProducts from './EventChannelProducts';

const inS = { padding: '9px 11px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 14 };

export const dynamic = 'force-dynamic';

const PLAT = {
  google: { n: 'Google', c: '#4285F4' }, meta: { n: 'Meta', c: '#0866ff' },
  tiktok: { n: 'TikTok', c: '#111' }, youtube: { n: 'YouTube', c: '#ff0000' },
};
const AYK = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// Platformlar aktifi farklı yazar (Google ENABLED, Meta ACTIVE, TikTok ENABLE) — pasif tek: PAUSED vb.
const aktifDegil = (s) => !/^(ENABLED?|ACTIVE)$/i.test(String(s || '').trim());
const dgun = (d) => { const t = new Date(d); return `${t.getDate()} ${AYK[t.getMonth()]}`; };

function verdict(roas) {
  const r = Number(roas) || 0;
  if (r >= 1.5) return { label: '✅ Kârlı çalışıyor', c: '#16a34a', bg: '#f0fdf4', note: `Her 1₺ reklam ${r.toFixed(2)}₺ getiri sağlıyor — işe yarıyor, bütçe artırılabilir.` };
  if (r >= 1) return { label: '🟡 Başabaş üstü', c: '#d97706', bg: '#fffbeb', note: `1₺ → ${r.toFixed(2)}₺. Kâr ince; hedefleme/kelime optimize edilirse büyür.` };
  if (r >= 0.5) return { label: '🟠 Zayıf — başabaşın altında', c: '#ea580c', bg: '#fff7ed', note: `1₺ → ${r.toFixed(2)}₺ (zarar). Dönüşüm/ürün sayfası/fiyat iyileştir, yoksa bütçe kıs.` };
  return { label: '🔴 Para yakıyor', c: '#dc2626', bg: '#fef2f2', note: `1₺ → ${r.toFixed(2)}₺. Etkisi yok denecek kadar az — durdur veya tamamen yeniden kurgula.` };
}

export default async function Pazarlama() {
  const supabase = createClient();
  const { data: allDays } = await supabase.from('sales_daily').select('date,revenue').order('date', { ascending: true });
  const { data: webDaily } = await supabase.from('shopify_daily').select('date,total_sales').eq('period', 'ay').order('date', { ascending: true });
  const { data: events } = await supabase.from('events').select('*').order('start_date', { ascending: true });
  const { data: ads } = await supabase.from('ad_campaigns').select('*').eq('period', '30d').order('spend', { ascending: false });
  // Kanal-bazlı ölçüm için: Trendyol ürün katalogu + ürün×gün cirosu, tüm HB kalemleri
  const { data: prodList } = await supabase.from('products').select('id,title');
  const { data: pmd } = await supabase.from('product_metrics_daily').select('product_id,date,revenue').not('revenue', 'is', null).limit(20000);
  const { data: hbAll } = await supabase.from('hb_order_items').select('order_date,total_price,status,title').limit(5000);

  const tgt = (a) => a.target
    || (/hepsiburada/i.test(a.name || '') ? 'hepsiburada'
      : /trendyol/i.test(a.name || '') ? 'trendyol' : 'web');
  const adList = (ads || []).map((a) => ({ ...a, target: tgt(a) }));
  const tyAds = adList.filter((a) => a.target === 'trendyol');
  const hbAds = adList.filter((a) => a.target === 'hepsiburada');
  const webAds = adList.filter((a) => a.target !== 'trendyol' && a.target !== 'hepsiburada');
  const totalSpend = adList.reduce((s, a) => s + Number(a.spend || 0), 0);
  const totalReturn = adList.reduce((s, a) => s + Number(a.spend || 0) * Number(a.roas || 0), 0);
  const combinedRoas = totalSpend > 0 ? (totalReturn / totalSpend) : 0;

  const tyDays = (allDays || []).slice(-30).map((d) => ({ date: d.date, v: d.revenue }));
  const webDays = (webDaily || []).slice(-30).map((d) => ({ date: d.date, v: d.total_sales }));

  // Hepsiburada'nın günlük tablosu yok — sipariş kalemlerinden hesaplanır.
  // İptal/iade kalemler hariç; tarih TR gününe göre gruplanır ve satış olmayan günler 0 yazılır
  // (aksi halde grafik eksik günleri atlayıp yanlış eğim gösterir).
  const HB_HARIC = new Set(['CancelledByCustomer', 'CancelledBySap', 'CancelledByMerchant', 'ClaimCreated', 'Undelivered']);
  // HB günlük toplam + ürün×gün (tüm geçmiş; TR gününe göre, iptal/iade hariç)
  const hbTotal = {}, hbByTitle = {};
  for (const it of hbAll || []) {
    if (HB_HARIC.has(it.status) || !it.order_date) continue;
    const g = new Date(it.order_date).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
    const v = Number(it.total_price || 0);
    hbTotal[g] = (hbTotal[g] || 0) + v;
    if (it.title) { (hbByTitle[it.title] = hbByTitle[it.title] || {})[g] = (hbByTitle[it.title]?.[g] || 0) + v; }
  }
  const hbDays = tyDays.map((d) => ({ date: d.date, v: Math.round(hbTotal[d.date] || 0) }));
  const hbToplam = hbDays.reduce((s, d) => s + d.v, 0);

  // Kampanyaya bağlanabilecek ürünler + web ürün×gün satışı (GA4)
  const { data: urunGunler } = await supabase.from('product_daily_web')
    .select('item_name,date,qty,revenue').order('date', { ascending: true }).limit(5000);
  const urunSecenek = [...new Set((urunGunler || []).map((r) => r.item_name))].sort((a, b) => a.localeCompare(b, 'tr'));

  const idxByDate = (d) => tyDays.findIndex((x) => x.date === d);
  const avgAround = (idx, dir) => {
    let s = 0, n = 0;
    for (let k = 1; k <= 7; k++) { const j = idx + dir * k; if (j >= 0 && j < tyDays.length) { s += Number(tyDays[j].v); n++; } }
    return n ? s / n : 0;
  };
  // Grafikte görünecek olaylar: tarih aralığı pencereyle KESİŞENLER (yalnız başlangıcı
  // pencerede olanlar değil — önce başlayıp içeride biten kampanyalar da görünmeli).
  const ilkGun = tyDays[0]?.date, sonGun = tyDays[tyDays.length - 1]?.date;
  const evMarks = (events || [])
    .filter((e) => ilkGun && (e.end_date || e.start_date) >= ilkGun && e.start_date <= sonGun)
    .map((e) => {
      const i = idxByDate(e.start_date);
      const ref = i >= 0 ? i : 0;
      const before = avgAround(ref, -1), after = avgAround(ref, +1);
      // Kampanyaya bağlı ürünlerin BAŞLANGIÇTAN İTİBAREN günlük web satışı
      const secilen = (e.products || '').split('|').map((s) => s.trim()).filter(Boolean);
      let urunOzet = null;
      if (secilen.length) {
        const bitis = e.end_date || null;
        const ilgili = (urunGunler || []).filter((r) =>
          secilen.includes(r.item_name) && r.date >= e.start_date && (!bitis || r.date <= bitis));
        const gunMap = {};
        const perUrun = {};
        for (const r of ilgili) {
          gunMap[r.date] = (gunMap[r.date] || 0) + Number(r.qty || 0);
          const p = perUrun[r.item_name] || (perUrun[r.item_name] = { adet: 0, ciro: 0 });
          p.adet += Number(r.qty || 0); p.ciro += Number(r.revenue || 0);
        }
        urunOzet = {
          urunler: secilen,
          perUrun,
          gunler: Object.entries(gunMap).sort(([a], [b]) => a.localeCompare(b)).map(([d, q]) => ({ d, q })),
          toplamAdet: ilgili.reduce((s, r) => s + Number(r.qty || 0), 0),
          toplamCiro: Math.round(ilgili.reduce((s, r) => s + Number(r.revenue || 0), 0)),
        };
      }
      return {
        ...e, i,
        before: Math.round(before), after: Math.round(after),
        pct: before > 0 ? Math.round((after - before) / before * 100) : null,
        urunOzet,
      };
    });

  // ---- Çok kanallı ölçüm altyapısı — her kanal KENDİ ayrı kaynağından ----
  // Trendyol = sales_daily · Shopify(web-only) = GA4 product_daily_web (marketplace HARİÇ)
  // Hepsiburada = hb_order_items · Hepsi = üçünün toplamı (çift sayma yok).
  const tyTotal = {}; for (const d of allDays || []) tyTotal[d.date] = Number(d.revenue) || 0;
  const webTotal = {}; // Shopify web-only (GA4): shopify_daily Trendyol'u da içerdiği için kullanılmaz
  const webByName = {};
  for (const r of urunGunler || []) {
    webTotal[r.date] = (webTotal[r.date] || 0) + Number(r.revenue || 0);
    (webByName[r.item_name] = webByName[r.item_name] || {})[r.date] = (webByName[r.item_name]?.[r.date] || 0) + Number(r.revenue || 0);
  }
  const idToTitle = {}; for (const p of prodList || []) idToTitle[p.id] = p.title;
  const tyByTitle = {};
  for (const r of pmd || []) { const t = idToTitle[r.product_id]; if (!t) continue; (tyByTitle[t] = tyByTitle[t] || {})[r.date] = (tyByTitle[t]?.[r.date] || 0) + Number(r.revenue || 0); }

  // Kanala bağlı ürün katalogları
  const catalogs = {
    trendyol: [...new Set((prodList || []).map((p) => p.title).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    web: urunSecenek,
    hepsiburada: [...new Set((hbAll || []).map((it) => it.title).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
  };

  // Kapsama (min/max) — pencere dışında değer null (0 değil "veri yok")
  const cov = (obj) => { const ks = Object.keys(obj); if (!ks.length) return null; ks.sort(); return [ks[0], ks[ks.length - 1]]; };
  const covTy = cov(tyTotal), covWeb = cov(webTotal), covHb = cov(hbTotal);
  const covMap = (m) => { let mn, mx; for (const t in m) for (const d in m[t]) { if (!mn || d < mn) mn = d; if (!mx || d > mx) mx = d; } return mn ? [mn, mx] : null; };
  const covTyP = covMap(tyByTitle), covWebP = covMap(webByName);
  // Hepsi kapsamı = üç kanalın birleşimi (herhangi birinde veri olan gün aralığı)
  const _mins = [covWeb, covTy, covHb].filter(Boolean).map((c) => c[0]).sort();
  const _maxs = [covWeb, covTy, covHb].filter(Boolean).map((c) => c[1]).sort();
  const covGenel = _mins.length ? [_mins[0], _maxs[_maxs.length - 1]] : null;

  // Sürekli tarih ekseni (son ~150 gün) — pencere hesapları takvim günüyle çalışsın
  const addDays = (iso, k) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  const axisMax = (allDays || []).length ? allDays[allDays.length - 1].date : sonGun;
  const axisMinRaw = (allDays || []).length ? allDays[0].date : ilkGun;
  const axisMin = axisMax ? (addDays(axisMax, -150) > (axisMinRaw || '') ? addDays(axisMax, -150) : axisMinRaw) : null;
  const dates = [];
  if (axisMin && axisMax) { let d = axisMin; while (d <= axisMax) { dates.push(d); d = addDays(d, 1); } }

  const inCov = (c, d) => c && d >= c[0] && d <= c[1];
  function seriesFor(ch, prods) {
    const p = prods.filter(Boolean);
    const useP = p.length > 0 && ch !== 'genel';
    if (ch === 'trendyol') {
      const c = useP ? covTyP : covTy;
      return dates.map((d) => (inCov(c, d) ? (useP ? p.reduce((s, t) => s + (tyByTitle[t]?.[d] || 0), 0) : (tyTotal[d] || 0)) : null));
    }
    if (ch === 'web') {
      const c = useP ? covWebP : covWeb;
      return dates.map((d) => (inCov(c, d) ? (useP ? p.reduce((s, t) => s + (webByName[t]?.[d] || 0), 0) : (webTotal[d] || 0)) : null));
    }
    if (ch === 'hepsiburada') {
      return dates.map((d) => (inCov(covHb, d) ? (useP ? p.reduce((s, t) => s + (hbByTitle[t]?.[d] || 0), 0) : (hbTotal[d] || 0)) : null));
    }
    // Hepsi = Shopify(web-only) + Trendyol + Hepsiburada; kapsam = kanalların birleşimi
    return dates.map((d) => (inCov(covGenel, d) ? (webTotal[d] || 0) + (tyTotal[d] || 0) + (hbTotal[d] || 0) : null));
  }

  const CH_ETIKET = { trendyol: 'Trendyol', web: 'Shopify', hepsiburada: 'Hepsiburada', genel: 'Hepsi' };
  const evForImpact = evMarks.map((e) => {
    const ch = e.channel || 'trendyol';
    // Ürün filtresi yalnız kanal AÇIKÇA seçilmişse uygulanır. Eski olaylarda (channel null)
    // products alanı web adlarıydı ve ölçüm Trendyol TOPLAMIYDI — o davranışı bozma.
    const prods = e.channel ? (e.products || '').split('|').map((s) => s.trim()).filter(Boolean) : [];
    const useP = prods.length > 0 && ch !== 'genel';
    const kat = catalogs[ch] || [];
    return {
      id: e.id, title: e.title, start_date: e.start_date, end_date: e.end_date,
      channel: ch, kanalAd: CH_ETIKET[ch],
      urunSay: useP ? prods.length : 0, eslesen: useP ? prods.filter((x) => kat.includes(x)).length : null,
      series: seriesFor(ch, prods),
    };
  });

  return (
    <>
      <h1 className="h1">Pazarlama Etkisi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Reklamlar isimleriyle + her birinin etkisi. Reklamlar yönlendirdikleri kanalın satış grafiğinde, tarih aralığını kapsayan barlar olarak görünür (web reklamları web satışında, Trendyol reklamları Trendyol satışında). Kanallar: Trendyol · Web sitesi · Hepsiburada.</p>

      {evMarks.length > 0 && (
        <div className="card">
          <h2>Olay etkileri · özet</h2>
          <ImpactTable dates={dates} events={evForImpact} />
          <p className="sub" style={{ margin: '12px 0 0' }}>
            Kampanyaya ürün bağlandıysa o ürünlerin <b>web sitesi</b> satışı da aşağıda gün gün listelenir.
          </p>

          {/* Kampanyaya bağlı ürünlerin günlük web satışı */}
          {evMarks.filter((e) => e.urunOzet).map((e, idx) => (
            <div key={e.id} style={{ marginTop: 14, padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e7e5e4' }}>
              <p style={{ margin: '0 0 2px', fontSize: 13.5, fontWeight: 600 }}>🎁 {e.title} — kampanya ürünleri (web sitesi)</p>
              <p className="sub" style={{ margin: '0 0 8px' }}>
                {dgun(e.start_date)}’den{e.end_date ? ` ${dgun(e.end_date)}’e kadar` : ' bugüne'} toplam{' '}
                <b>{e.urunOzet.toplamAdet} adet</b> · {tl(e.urunOzet.toplamCiro)}
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, marginBottom: 8 }}>
                <tbody>
                  {e.urunOzet.urunler.map((u) => {
                    const p = e.urunOzet.perUrun[u];
                    return (
                      <tr key={u} style={{ borderTop: '1px solid #eef2f6' }}>
                        <td style={{ padding: '5px 0' }}>{u}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{p ? p.adet : 0} adet</td>
                        <td style={{ textAlign: 'right', color: '#78716c', whiteSpace: 'nowrap', paddingLeft: 12 }}>{tl(Math.round(p ? p.ciro : 0))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {e.urunOzet.gunler.length > 0 ? (
                <>
                  <p style={{ margin: '0 0 5px', fontSize: 11.5, color: '#a8a29e' }}>Gün gün satış adedi:</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {e.urunOzet.gunler.map((g) => (
                      <span key={g.d} style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 7, background: '#fff', border: '1px solid #e7e5e4' }}>
                        {dgun(g.d)} · <b>{g.q}</b>
                      </span>
                    ))}
                  </div>
                </>
              ) : <p className="sub" style={{ margin: 0 }}>Bu dönemde bu ürünlerden web sitesinde satış görünmüyor.</p>}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Aktif reklamlar ve etkileri</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Platform platform: her kampanyanın işe yarayıp yaramadığı (ROAS, son 30 gün).</p>
        {adList.length === 0 && <p className="sub">Reklam verisi yok.</p>}
        {['google', 'meta', 'tiktok'].concat(
          [...new Set(adList.map((a) => a.platform))].filter((p) => !['google', 'meta', 'tiktok'].includes(p))
        ).map((platKey) => {
          const grup = adList.filter((a) => a.platform === platKey);
          if (!grup.length) return null;
          const plat = PLAT[platKey] || { n: platKey, c: '#78716c' };
          const gSpend = grup.reduce((s, a) => s + Number(a.spend || 0), 0);
          const gReturn = grup.reduce((s, a) => s + Number(a.spend || 0) * Number(a.roas || 0), 0);
          const gRoas = gSpend > 0 ? gReturn / gSpend : 0;
          const gConv = grup.reduce((s, a) => s + Number(a.conversions || 0), 0);
          return (
            <div key={platKey} style={{ marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
                padding: '8px 12px', borderRadius: 10, background: '#fafaf9', border: '1px solid #f0efec',
                borderLeft: `4px solid ${plat.c}` }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: plat.c }}>{plat.n}</span>
                <span style={{ fontSize: 12, color: '#78716c' }}>{grup.length} kampanya</span>
                <span style={{ marginLeft: 'auto', fontSize: 12.5, color: '#57534e' }}>
                  {tl(Math.round(gSpend))} · <b style={{ color: gRoas >= 1 ? '#16a34a' : '#dc2626' }}>{gRoas.toFixed(2)}x</b> · {Math.round(gConv)} dönüşüm
                </span>
              </div>
              {/* Yayında / duraklatılmış ayrı alt bölümler — durum tek bakışta ayrışsın */}
              {[
                { ad: '▶ Yayında', renk: '#16a34a', bg: '#f0fdf4', liste: grup.filter((a) => !aktifDegil(a.status)) },
                { ad: '⏸ Duraklatılmış', renk: '#78716c', bg: '#f5f5f4', liste: grup.filter((a) => aktifDegil(a.status)) },
              ].filter((b) => b.liste.length).map((bolum) => (
                <div key={bolum.ad}>
                  <p style={{ margin: '10px 0 0 14px', fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em',
                    color: bolum.renk, textTransform: 'uppercase' }}>{bolum.ad} ({bolum.liste.length})</p>
                  {bolum.liste.map((a) => {
                    const pasif = aktifDegil(a.status);
                    const isTyLow = a.target === 'trendyol' && Number(a.roas) < 1;
                    const v = isTyLow
                      ? { label: '🟡 ROAS düşük görünüyor ama YANILTICI', c: '#d97706', bg: '#fffbeb', note: `Bu reklam Trendyol'a yönlendiriyor — dönüşüm Trendyol'da gerçekleşir ve reklam panelinde GÖRÜNMEZ (${Number(a.roas).toFixed(2)}x ölçülemiyor). Gerçek etkiyi sadece ROAS'tan değil, bu dönemde ürünün Trendyol satışındaki değişimden ölç. Trendyol'a trafik + komisyon maliyeti de var, ama "para yakıyor" demeden önce satışa bak.` }
                      : verdict(a.roas);
                    return (
                      <div key={a.id} style={{ padding: '10px 0 10px 14px', borderBottom: '1px solid #f5f5f4',
                        opacity: pasif ? 0.75 : 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                            color: pasif ? '#78716c' : '#16a34a', background: pasif ? '#f5f5f4' : '#f0fdf4',
                            border: `1px solid ${pasif ? '#e7e5e4' : '#bbf7d0'}` }}>
                            {pasif ? '⏸ PAUSED' : '▶ ' + a.status}
                          </span>
                          {(() => {
                            const K = { trendyol: ['Trendyol', '#f97316', '#fff7ed'], hepsiburada: ['Hepsiburada', '#ff6000', '#fff7ed'] }[a.target] || ['Web', '#2563eb', '#eff6ff'];
                            return <span style={{ fontSize: 10.5, fontWeight: 600, color: K[1], background: K[2], padding: '2px 7px', borderRadius: 10 }}>{K[0]}</span>;
                          })()}
                          <span style={{ fontWeight: 600, fontSize: 14 }}>{a.name}</span>
                          <span style={{ marginLeft: 'auto', fontSize: 13, color: '#57534e' }}>{tl(a.spend)} · <b style={{ color: v.c }}>{Number(a.roas).toFixed(2)}x</b> · {a.conversions ?? 0} dönüşüm</span>
                        </div>
                        <div style={{ marginTop: 6, background: v.bg, borderRadius: 8, padding: '7px 10px', fontSize: 12.5, color: v.c }}>
                          <b>{v.label}.</b> {v.note}{pasif ? ' (Kampanya şu an duraklatılmış — rakamlar son 30 günün izidir.)' : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}
        {adList.length > 0 && (
          <div style={{ marginTop: 12, fontSize: 13, color: '#1c1917' }}>
            Toplam harcama: <b>{tl(totalSpend)}</b> · birleşik <b style={{ color: combinedRoas >= 1 ? '#16a34a' : '#dc2626' }}>{combinedRoas.toFixed(2)}x ROAS</b>
            {combinedRoas < 1 && <span style={{ color: '#92400e' }}> — ama bu ROAS, Trendyol reklamlarının dönüşümünü İÇERMEZ (orada satış reklam panelinde ölçülemez). Sadece bu sayıya bakıp kesme: web reklamlarında para yakanı kes; Trendyol reklamlarını o dönemdeki gerçek Trendyol satış değişimiyle değerlendir.</span>}
          </div>
        )}
      </div>

      <Chart title="🟠 Trendyol satışı + Trendyol reklamları" sub="Günlük Trendyol satışı (gerçek) + Trendyol'a yönlendiren reklamlar (bar = aktif tarih aralığı, renk = ROAS)." days={tyDays} ads={tyAds} events={evMarks} color="#f97316" />
      <Chart title="🌐 Web sitesi satışı + web reklamları" sub="Günlük web (Shopify) satışı + web sitesine yönlendiren reklamlar. Turuncu işaretler = olaylar." days={webDays} ads={webAds} events={evMarks} color="#2563eb" />
      {hbToplam > 0 && (
        <Chart title="🟧 Hepsiburada satışı" color="#ff6000" days={hbDays} ads={hbAds} events={evMarks}
          sub="Günlük Hepsiburada satışı (sipariş kalemlerinden, iptal/iade hariç). Satış olmayan günler sıfır gösterilir. Hepsiburada'ya yönlendiren reklam tanımlıysa barlarda görünür." />
      )}

      <div className="card">
        <h2>Olaylar ve etkisi</h2>
        {evMarks.length === 0 && <p className="sub">Bu dönemde işaretli olay yok.</p>}
        {evMarks.map((e, n) => <EventRow key={e.id} e={e} n={n + 1} catalogs={catalogs} />)}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: '#fffbeb', borderRadius: 8, padding: 10, marginTop: 12 }}>
          <span style={{ color: '#d97706' }}>⚠</span>
          <p style={{ margin: 0, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
            Korelasyon ≠ nedensellik. Aynı dönemde başka etkenler (indirim, mevsim, eş zamanlı reklam) de olabilir. Kesin kanıt için kontrol dönemi / lift testi gerekir — bu sayılar yön gösterir.
          </p>
        </div>
      </div>

      <div className="card">
        <h2>Olay ekle</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>Kendi pazarlama olaylarını gir (influencer, kampanya, sosyal post) — grafiğe işaretlenir.</p>
        <form action={addEvent} style={{ display: 'grid', gap: 8, maxWidth: 520 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ flex: 1, minWidth: 150 }}>
              <span style={{ display: 'block', fontSize: 11, color: '#a8a29e', marginBottom: 2 }}>Başlangıç tarihi</span>
              <input type="date" name="date" required style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
            </label>
            <label style={{ flex: 1, minWidth: 150 }}>
              <span style={{ display: 'block', fontSize: 11, color: '#a8a29e', marginBottom: 2 }}>Bitiş tarihi (opsiyonel)</span>
              <input type="date" name="end_date" style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select name="type" style={{ ...inS, flex: 1 }}>
              <option value="influencer">Influencer</option>
              <option value="social">Sosyal medya postu</option>
              <option value="google_ads">Google Ads</option>
              <option value="meta">Meta (Instagram/Facebook)</option>
              <option value="discount">İndirim/kampanya</option>
              <option value="launch">Ürün lansmanı</option>
              <option value="other">Diğer</option>
            </select>
          </div>
          <input type="text" name="title" placeholder="Başlık (ör. @dr.cilt ile iş birliği)" required style={inS} />
          <input type="text" name="description" placeholder="Açıklama — ne yapıldı (opsiyonel)" style={inS} />
          <input type="url" name="link" placeholder="Bağlantı (instagram.com/... — opsiyonel)" style={inS} />
          <EventChannelProducts catalogs={catalogs} />
          <button type="submit" style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer', justifySelf: 'start' }}>
            Olayı ekle
          </button>
        </form>
      </div>
    </>
  );
}
