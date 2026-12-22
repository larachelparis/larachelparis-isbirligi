import { createClient } from '../../lib/supabase/server';
import { num, tl } from '../../lib/ui';
import BundleListing from './BundleListing';

export const dynamic = 'force-dynamic';

const kisa = (s, n = 42) => { const t = (s || '').split('/')[0].trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

// 2 veya 3 ürünlük set kartları
function BundleGrid({ list, bul, kisa }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: 12 }}>
      {list.map((r, i) => {
        const adlar = [r.urun_a, r.urun_b, r.urun_c].filter(Boolean);
        const bilgi = adlar.map((ad) => ({ ad, p: bul(ad) }));
        const fiyatlar = bilgi.map((u) => u.p.fiyat).filter(Boolean);
        const setFiyat = fiyatlar.length === adlar.length ? fiyatlar.reduce((a, b) => a + b, 0) : null;
        const zincir = r.kanit === 'zincir';
        const tl2 = (v) => Number(v || 0).toLocaleString('tr-TR') + '₺';
        return (
          <div key={i} style={{ border: '1px solid #e7e5e4', borderRadius: 12, padding: 12, background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                background: Number(r.lift) >= 5 ? '#f0fdf4' : '#f7fee7', color: Number(r.lift) >= 5 ? '#16a34a' : '#65a30d' }}>
                {Number(r.lift).toFixed(1)}× yakınlık
              </span>
              <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 7px', borderRadius: 10,
                background: zincir ? '#eff6ff' : '#f0fdf4', color: zincir ? '#2563eb' : '#16a34a' }}>
                {zincir ? 'zincir' : 'gözlenen'}
              </span>
              <span style={{ fontSize: 11.5, color: '#78716c' }}>
                {r.birlikte ? `${r.birlikte} sepet` : 'ikili bağlardan'}
                {r.guven != null ? ` · güven %${Number(r.guven).toFixed(0)}` : ''}
              </span>
            </div>

            <p style={{ margin: '0 0 3px', fontSize: 15, fontWeight: 700, color: '#1c1917' }}>
              {r.senaryo_ad || `${adlar.length} ürünlük set`}
            </p>
            {r.senaryo_aciklama && (
              <p style={{ margin: '0 0 9px', fontSize: 12.5, color: '#57534e', lineHeight: 1.5 }}>{r.senaryo_aciklama}</p>
            )}

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              {bilgi.map((u, k) => (
                <div key={k} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  {/* Görsel kutusu: kare oran, ürün KIRPILMADAN sığar (contain).
                      "+" işareti bu kutuya göre konumlanır, sütuna göre değil — böylece
                      ad/fiyat satırları uzayınca hizası bozulmaz. */}
                  <div style={{ position: 'relative', width: '100%' }}>
                    <div style={{
                      width: '100%', aspectRatio: '1', borderRadius: 8, background: '#fff',
                      border: `1px ${u.p.image ? 'solid #f0efec' : 'dashed #e7e5e4'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      padding: 6, boxSizing: 'border-box', overflow: 'hidden',
                    }}>
                      {u.p.image
                        ? <img src={u.p.image} alt={kisa(u.ad, 60)} loading="lazy"
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
                        : <span style={{ color: '#d6d3d1', fontSize: 10 }}>görsel yok</span>}
                    </div>
                    {k < bilgi.length - 1 && (
                      <span style={{ position: 'absolute', right: -10, top: '50%', transform: 'translateY(-50%)',
                        width: 18, height: 18, borderRadius: 9, background: '#f5f5f4', border: '1px solid #e7e5e4',
                        color: '#57534e', fontSize: 12, fontWeight: 700, lineHeight: '16px', textAlign: 'center', zIndex: 1 }}>+</span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: 10.5, color: '#57534e', textAlign: 'center', lineHeight: 1.3 }}>{kisa(u.ad, adlar.length > 2 ? 30 : 44)}</p>
                  {u.p.fiyat && <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#78716c' }}>{tl2(u.p.fiyat)}</p>}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid #f5f5f4', fontSize: 12, color: '#78716c' }}>
              {setFiyat ? (
                <>Ayrı ayrı <b style={{ color: '#1c1917' }}>{tl2(setFiyat)}</b> ·{' '}
                  %{adlar.length > 2 ? 15 : 10} set indirimiyle{' '}
                  <b style={{ color: '#16a34a' }}>{tl2(Math.round(setFiyat * (adlar.length > 2 ? 0.85 : 0.9)))}</b></>
              ) : r.ort_tutar ? <>Sepet ortalaması {tl2(r.ort_tutar)}</> : <>Fiyat bilgisi eksik</>}
            </div>

            <BundleListing urunler={adlar} senaryoAd={r.senaryo_ad} senaryoAciklama={r.senaryo_aciklama}
              indirim={adlar.length > 2 ? 15 : 10} />
          </div>
        );
      })}
    </div>
  );
}

export default async function Setler() {
  const supabase = createClient();
  const [{ data: ciftler }, { data: ozet }, { data: setler }] = await Promise.all([
    supabase.from('bundle_affinity').select('*').order('lift', { ascending: false }),
    supabase.from('basket_summary').select('*'),
    supabase.from('products')
      .select('id,title,sale_price,ty_visible_price,sales_units_30d,sales_revenue_30d,'
        + 'sales_units_365d,stock,ty_views,ty_favorite_count,on_sale,ty_archived')
      .or('title.ilike.%set%,title.ilike.%seti%,title.ilike.%ikili%'),
  ]);

  // Bundle ürün adı → görsel + fiyat. Eşleşme anahtarı: başlığın "/" öncesi kısmı
  // (sepet analizi Trendyol sipariş satırındaki adı aynı şekilde kısaltıyor).
  const { data: tumUrun } = await supabase.from('products').select('title,image,sale_price,sales_revenue_30d');
  // Sipariş satırındaki ad ile katalog başlığı birebir aynı değil: Trendyol bazı ürünlerde
  // "Șampuanı" (U+0218, virgüllü S) gibi farklı karakter ve farklı büyük/küçük yazım kullanıyor.
  // Bu yüzden anahtar agresif sadeleştirilir: aksan/karakter varyantları eşitlenir, boşluk ve
  // noktalama atılır. Yine tutmazsa ilk 22 karakterle önek eşleşmesi denenir.
  const anahtar = (s) => (s || '').split('/')[0]
    .replace(/[Șş̧Ş]/g, 'ş').replace(/[İIı]/g, 'i').replace(/[Ț]/g, 't')
    .toLocaleLowerCase('tr')
    .replace(/[^a-zçğıöşü0-9]/g, '');
  const urunBilgi = {};
  for (const p of tumUrun || []) {
    const k = anahtar(p.title);
    if (k && !urunBilgi[k]) urunBilgi[k] = { image: p.image, fiyat: Number(p.sale_price) || null };
  }
  const anahtarlar = Object.keys(urunBilgi);
  const bul = (ad) => {
    const k = anahtar(ad);
    if (urunBilgi[k]) return urunBilgi[k];
    const on = k.slice(0, 22);
    if (on.length >= 12) {
      const eslesen = anahtarlar.find((x) => x.startsWith(on) || on.startsWith(x.slice(0, 22)));
      if (eslesen) return urunBilgi[eslesen];
    }
    return {};
  };

  const C = ciftler || [];
  const O = (ozet || []).sort((a, b) => (b.siparis || 0) - (a.siparis || 0));
  const ana = O[0];
  const S = (setler || []).sort((a, b) => Number(b.sales_revenue_30d || 0) - Number(a.sales_revenue_30d || 0));
  const setOlu = S.filter((s) => !Number(s.sales_units_30d));
  const setCiro = S.reduce((t, s) => t + Number(s.sales_revenue_30d || 0), 0);
  // --- Mevcut setlerin performansi ---
  const setAdet30 = S.reduce((t, s) => t + Number(s.sales_units_30d || 0), 0);
  const setAdet365 = S.reduce((t, s) => t + Number(s.sales_units_365d || 0), 0);
  const setGoruntulenme = S.reduce((t, s) => t + Number(s.ty_views || 0), 0);
  const satanSet = S.filter((s) => Number(s.sales_units_30d) > 0).length;
  const toplamCiro30 = (tumUrun || []).reduce((t, p) => t + Number(p.sales_revenue_30d || 0), 0);
  const setPay = toplamCiro30 ? (setCiro / toplamCiro30) * 100 : 0;
  const setFiyat = (s) => Number(s.ty_visible_price ?? s.sale_price) || null;
  // Her set icin tek satirlik teshis: neden satmiyor? Once engelleri, sonra talep sinyalini soyle.
  const teshis = (s) => {
    if (s.ty_archived) return ['Arşivde', '#a8a29e', '#f5f5f4'];
    if (!setFiyat(s)) return ['Fiyat yok', '#dc2626', '#fef2f2'];
    if (!s.on_sale) return ['Satışta değil', '#dc2626', '#fef2f2'];
    if (!Number(s.stock)) return ['Stok yok', '#dc2626', '#fef2f2'];
    if (Number(s.sales_units_30d) > 0) return ['Satıyor', '#16a34a', '#f0fdf4'];
    if (Number(s.ty_views) >= 300) return ['Trafik var, satış yok', '#d97706', '#fffbeb'];
    return ['Trafik yok', '#78716c', '#f5f5f4'];
  };
  const trafikliOlu = S.filter((s) => !Number(s.sales_units_30d) && Number(s.ty_views) >= 300);

  // Fırsat puanı: yakınlık gücü (lift) × hacim. Yalnız lift'e bakmak 5 sepetlik gürültüyü
  // 25 sepetlik gerçek rutinin önüne koyar; yalnız hacme bakmak tesadüfi çiftleri öne alır.
  const puan = (r) => (Number(r.lift) || 0) * Math.sqrt(Number(r.birlikte) || 0);
  const guclu = C.filter((r) => Number(r.lift) >= 1.5).sort((a, b) => puan(b) - puan(a));
  // İsimlendirilmiş olanlar öne: adsız kart "3 ürünlük set" diye görünüyor, değeri düşük
  const sirala = (a, b) => (!!b.senaryo_ad - !!a.senaryo_ad) || puan(b) - puan(a);
  const ikili = guclu.filter((r) => (r.boyut || 2) === 2).sort(sirala);
  const uclu = guclu.filter((r) => r.boyut === 3).sort(sirala);
  const tesaduf = C.filter((r) => Number(r.lift) < 1 && (r.boyut || 2) === 2).sort((a, b) => b.birlikte - a.birlikte);

  const artis = ana?.tek_urun_aov ? (Number(ana.coklu_urun_aov) / Number(ana.tek_urun_aov)) : null;

  return (
    <>
      <h1 className="h1">Set / Bundle Fırsatları</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Hangi ürünlerin birlikte satılacağını tahminle değil, <b>gerçek sepet verisiyle</b> belirler.
        Son 90 günün siparişlerinde birlikte alınan ürünler <b>yakınlık gücüne (lift)</b> göre sıralanır.
      </p>

      {!ana ? (
        <div className="card"><p className="sub">Sepet verisi henüz yok — haftalık senkron (sync_bundle_affinity.py) ilk çalışmasında dolacak.</p></div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Ortalama sepet (AOV)</p><p className="v">{tl(ana.aov)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{num(ana.siparis)} sipariş · {ana.kanal}</p></div>
            <div className="mc"><p className="l">Çoklu ürünlü sepet</p><p className="v" style={{ color: Number(ana.coklu_oran) < 30 ? '#d97706' : '#16a34a' }}>%{ana.coklu_oran}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>2+ farklı ürün</p></div>
            <div className="mc"><p className="l">Tek ürünlü sepet</p><p className="v">{tl(ana.tek_urun_aov)}</p></div>
            <div className="mc"><p className="l">Çok ürünlü sepet</p><p className="v" style={{ color: '#16a34a' }}>{tl(ana.coklu_urun_aov)}</p>
              {artis && <p style={{ margin: '2px 0 0', fontSize: 11, color: '#16a34a' }}>{artis.toFixed(1)}× daha yüksek</p>}
            </div>
          </div>

          <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
            <p style={{ margin: 0, fontSize: 14, color: '#166534', lineHeight: 1.7 }}>
              💡 <b>Fırsatın büyüklüğü:</b> Sepetlerin yalnız <b>%{ana.coklu_oran}</b>’inde birden fazla ürün var.
              İkinci ürün giren sepet <b>{tl(ana.tek_urun_aov)} → {tl(ana.coklu_urun_aov)}</b> ({artis ? artis.toFixed(1) : '—'}× ) çıkıyor.
              Çoklu sepet oranını 10 puan artırmak, aynı trafikle{' '}
              <b>{tl(Math.round(Number(ana.siparis) * 0.10 * (Number(ana.coklu_urun_aov) - Number(ana.tek_urun_aov))))}</b>{' '}
              ek ciro demek (90 günde, mevcut sipariş sayısıyla).
            </p>
          </div>
        </>
      )}

      {S.length > 0 && (
        <div className="card">
          <h2>📊 Mevcut setlerin performansı</h2>
          <p className="sub" style={{ margin: '0 0 12px' }}>
            Katalogdaki <b>{S.length} set</b> son 30 günde <b>{num(setAdet30)} adet</b> · <b>{tl(Math.round(setCiro))}</b> ciro yaptı
            {toplamCiro30 > 0 ? <> — toplam cironun <b>%{setPay.toFixed(1)}</b>’i</> : null}.
            {setAdet365 > 0 ? <> Son 1 yılda toplam {num(setAdet365)} adet.</> : null}
          </p>

          <div className="metrics" style={{ marginBottom: 12 }}>
            <div className="mc"><p className="l">Satan set</p>
              <p className="v" style={{ color: satanSet ? '#16a34a' : '#dc2626' }}>{satanSet}<span style={{ fontSize: 13, color: '#a8a29e' }}>/{S.length}</span></p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>son 30 gün</p></div>
            <div className="mc"><p className="l">30g set cirosu</p><p className="v">{tl(Math.round(setCiro))}</p>
              {toplamCiro30 > 0 && <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>cironun %{setPay.toFixed(1)}’i</p>}</div>
            <div className="mc"><p className="l">Set görüntülenmesi</p><p className="v">{num(setGoruntulenme)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>Trendyol raporu</p></div>
            <div className="mc"><p className="l">Hiç satmayan</p>
              <p className="v" style={{ color: setOlu.length ? '#dc2626' : '#16a34a' }}>{setOlu.length}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>30 günde 0 adet</p></div>
          </div>

          {trafikliOlu.length > 0 && (
            <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#92400e', background: '#fffbeb',
              border: '1px solid #fde68a', borderRadius: 8, padding: '9px 11px' }}>
              🔎 <b>{trafikliOlu.length} set trafik alıyor ama hiç satmıyor</b> (toplam{' '}
              {num(trafikliOlu.reduce((t, x) => t + Number(x.ty_views || 0), 0))} görüntülenme, 0 satış).
              Talep var, dönüşüm yok — sorun büyük ihtimalle <b>fiyat</b> (set, tek tek almaktan pahalı olabilir),
              görsel/başlıkta set içeriğinin görünmemesi ya da yorum eksikliği. Yeni set açmadan önce
              bunları düzeltmek daha ucuz.
            </p>
          )}

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
              <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Set</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Fiyat</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>30g adet</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>30g ciro</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>1y adet</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntülenme</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Stok</th>
                <th style={{ fontWeight: 400, textAlign: 'right', width: 150 }}>Durum</th>
              </tr></thead>
              <tbody>
                {S.map((s) => {
                  const [dt, dc, dbg] = teshis(s);
                  const satti = Number(s.sales_units_30d) > 0;
                  return (
                    <tr key={s.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                      <td style={{ padding: '7px 0', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{kisa(s.title, 58)}</td>
                      <td style={{ textAlign: 'right' }}>{setFiyat(s) ? tl(setFiyat(s)) : <span style={{ color: '#dc2626' }}>yok</span>}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: satti ? '#16a34a' : '#dc2626' }}>{num(s.sales_units_30d || 0)}</td>
                      <td style={{ textAlign: 'right' }}>{tl(Math.round(Number(s.sales_revenue_30d || 0)))}</td>
                      <td style={{ textAlign: 'right', color: '#78716c' }}>{num(s.sales_units_365d || 0)}</td>
                      <td style={{ textAlign: 'right', color: '#78716c' }}>{s.ty_views ? num(s.ty_views) : '—'}</td>
                      <td style={{ textAlign: 'right', color: Number(s.stock) ? '#78716c' : '#dc2626' }}>{num(s.stock || 0)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span className="chip" style={{ background: dbg, color: dc }}>{dt}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sub" style={{ margin: '8px 0 0', fontSize: 11.5 }}>
            Görüntülenme, Trendyol Favori &amp; Görüntülenme raporundan gelir (elle yüklenir) — rapor eskiyse bu sütun da eskir.
          </p>
        </div>
      )}

      {ikili.length > 0 && (
        <div className="card">
          <h2>🔗 2’li set adayları · birlikte alınma bağı güçlü</h2>
          <p className="sub" style={{ margin: '0 0 10px' }}>
            <b>Lift</b> = bu iki ürünün birlikte alınma sıklığının, tesadüfen beklenene oranı.
            <b> 1.5×</b> üstü gerçek yakınlık demek. Sıralama yakınlık × hacim: az sepetli yüksek lift
            gürültü olabilir, ikisi birlikte değerlendirilir. <b>Güven</b> = A’yı alanların yüzde kaçı B’yi de aldı.
          </p>
          <BundleGrid list={ikili.slice(0, 12)} bul={bul} kisa={kisa} />
        </div>
      )}

      {uclu.length > 0 && (
        <div className="card">
          <h2>📦 3’lü set adayları · tam rutin</h2>
          <p className="sub" style={{ margin: '0 0 10px' }}>
            3 ve daha fazla farklı ürün içeren sepetler tüm siparişlerin yalnız <b>%5,9</b>’u olduğu için üçlüler iki
            kanıt türüyle bulunur: <b style={{ color: '#16a34a' }}>gözlenen</b> = üçü gerçekten birlikte alınmış;{' '}
            <b style={{ color: '#2563eb' }}>zincir</b> = üç ikili bağın da güçlü olması (doğrudan az görülse de tutarlı rutin).
            Üçlüler sepeti daha çok büyütür ama ikna eşiği yüksektir — önce ikilileri test et.
          </p>
          <BundleGrid list={uclu.slice(0, 12)} bul={bul} kisa={kisa} />
        </div>
      )}

      {tesaduf.length > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <h2 style={{ color: '#92400e' }}>⚠ Çok birlikte görünüyor ama bağı YOK</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>
            Bu ikililer sık birlikte alınıyor gibi görünür; aslında ikisi de çok satan ürün olduğu için aynı sepete
            düşüyorlar (lift &lt; 1 = beklenenden bile az). <b>Bunları set yapmak boşa çaba</b> — kalabalık ilk sıralar
            burada yanıltır.
          </p>
          {tesaduf.slice(0, 4).map((r, i) => (
            <p key={i} style={{ margin: '3px 0', fontSize: 12.5, color: '#57534e' }}>
              {kisa(r.urun_a, 34)} + {kisa(r.urun_b, 34)} — <b>{r.birlikte} kez</b> birlikte ama yakınlık yalnız <b>{Number(r.lift).toFixed(1)}×</b>
            </p>
          ))}
        </div>
      )}

            <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
        <h2 style={{ color: '#6d28d9' }}>Ne yapmalı?</h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#44403c', lineHeight: 1.9 }}>
          <li>
            <b>Yeni set kurmadan önce mevcutları kurtar.</b> {setOlu.length} set 30 gündür hiç satmıyor;
            fiyatı/stoğu olmayanlar zaten yayında görünmüyor. Ölü setleri kapat, sadece satanları besle —
            katalogda ölü set tutmak arama sıralamasını da aşağı çeker.
          </li>
          <li>
            <b>Setleri AOV’ye yakın kur.</b> Ortalama sepet {ana ? tl(ana.aov) : '—'}; mevcut setler bunun
            2–5 katı fiyatta. Müşteriden tek seferde 5× harcama istemek yerine, <b>2 ürünlük</b> ve
            AOV’nin ~1.5 katı (≈{ana ? tl(Math.round(Number(ana.aov) * 1.5)) : '—'}) setler dönüşür.
          </li>
          <li>
            <b>Yukarıdaki güçlü ikilileri set yap.</b> Bunlar zaten birlikte alınıyor — set yapmak yeni
            talep yaratmaz, var olan davranışı kolaylaştırır ve indirimle hızlandırır. En hızlı kazanç burada.
          </li>
          <li>
            <b>Çapraz satışı ürün sayfasına taşı.</b> “Birlikte alınanlar” bloğu, güven oranı yüksek ikililerde
            en çok işe yarar: A’yı alanların %{ikili[0]?.guven != null ? Number(ikili[0].guven).toFixed(0) : '—'}’i zaten B’yi de alıyor.
          </li>
          <li>
            <b>Ticari takvime bağla.</b> Sevgililer / 8 Mart / Şubat-Mart zirvesi için hazır set kurgusu,
            kampanya haftasından <b>2–3 hafta önce</b> yayına alınmalı (listeleme oturması ve reklam öğrenmesi için).
          </li>
        </ol>
        <p className="sub" style={{ margin: '10px 0 0', fontSize: 12 }}>
          Not: Birliktelik korelasyondur; “A alanlar B de alıyor” demek “A yüzünden B alıyor” demek değildir.
          Set kurduktan sonra etkisini <a href="/pazarlama" style={{ color: '#7c3aed' }}>Pazarlama Etkisi</a>’nde
          olay olarak işaretleyip ölç.
        </p>
      </div>
    </>
  );
}
