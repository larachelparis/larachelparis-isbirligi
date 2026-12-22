import { createClient } from '../../lib/supabase/server';
import { num, tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const GUN = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
// Sıralı (sequential) mavi rampa — açık = az, koyu = çok
const RAMPA = ['#f4f8fe', '#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#1c5cab', '#0d366b'];
const hh = (h) => String(h).padStart(2, '0') + ':00';

export default async function Saatlik({ searchParams }) {
  const supabase = createClient();
  const kanal = searchParams?.kanal || '';
  const olcu = searchParams?.olcu === 'ciro' ? 'ciro' : 'siparis';

  const { data: rowsAll } = await supabase.from('hourly_sales').select('*');
  const { data: meta } = await supabase.from('hourly_sales_meta').select('*');
  const all = rowsAll || [];
  const kanallar = [...new Set(all.map((r) => r.channel))].sort();
  const rows = kanal ? all.filter((r) => r.channel === kanal) : all;

  if (!all.length) {
    return (<>
      <h1 className="h1">Saatlik Satış Haritası</h1>
      <div className="card"><p className="sub">Veri henüz yok — günlük senkron (sync_hourly_sales.py) ilk çalışmasında dolacak.</p></div>
    </>);
  }

  const deger = (r) => (olcu === 'ciro' ? Number(r.revenue || 0) : Number(r.orders || 0));
  // hücre: [gün][saat]
  const hucre = Array.from({ length: 7 }, () => Array(24).fill(0));
  const saatTop = Array(24).fill(0);
  const gunTop = Array(7).fill(0);
  let toplam = 0, toplamSip = 0, toplamCiro = 0;
  for (const r of rows) {
    const v = deger(r);
    hucre[r.weekday][r.hour] += v;
    saatTop[r.hour] += v; gunTop[r.weekday] += v; toplam += v;
    toplamSip += Number(r.orders || 0); toplamCiro += Number(r.revenue || 0);
  }
  const enBuyukHucre = Math.max(...hucre.flat(), 1);
  const renk = (v) => (v <= 0 ? '#fafaf9' : RAMPA[Math.min(RAMPA.length - 1, Math.ceil((v / enBuyukHucre) * (RAMPA.length - 1)))]);

  // --- içgörüler ---
  const saatSira = saatTop.map((v, h) => ({ h, v })).sort((a, b) => b.v - a.v);
  const zirveSaat = saatSira[0];
  const olu = [...saatSira].reverse().slice(0, 3).map((x) => x.h).sort((a, b) => a - b);
  const gunSira = gunTop.map((v, g) => ({ g, v })).sort((a, b) => b.v - a.v);
  const enIyiGun = gunSira[0], enZayifGun = gunSira[gunSira.length - 1];
  // en yoğun 6 saatlik ardışık pencere
  let pencere = { bas: 0, v: -1 };
  for (let s = 0; s < 24; s++) {
    let t = 0;
    for (let i = 0; i < 6; i++) t += saatTop[(s + i) % 24];
    if (t > pencere.v) pencere = { bas: s, v: t };
  }
  const pencerePay = toplam ? (pencere.v / toplam) * 100 : 0;
  const gecePay = toplam ? ([22, 23, 0, 1, 2].reduce((s, h) => s + saatTop[h], 0) / toplam) * 100 : 0;
  const haftaSonuPay = toplam ? ((gunTop[5] + gunTop[6]) / toplam) * 100 : 0;
  const hafta5Ort = (gunTop.slice(0, 5).reduce((a, b) => a + b, 0)) / 5;
  const hsOrt = (gunTop[5] + gunTop[6]) / 2;

  // zirve hücre (gün+saat)
  let zirveH = { g: 0, h: 0, v: -1 };
  for (let g = 0; g < 7; g++) for (let h = 0; h < 24; h++) if (hucre[g][h] > zirveH.v) zirveH = { g, h, v: hucre[g][h] };

  const birim = olcu === 'ciro' ? (v) => tl(Math.round(v)) : (v) => num(v);
  const azVeri = rows.length > 0 && toplamSip < 200;

  const chip = (aktif, href, etiket) => (
    <a key={etiket} href={href} style={{ padding: '5px 12px', borderRadius: 16, border: `1px solid ${aktif ? '#2563eb' : '#e7e5e4'}`,
      background: aktif ? '#2563eb' : '#fff', color: aktif ? '#fff' : '#57534e', fontSize: 12.5, textDecoration: 'none' }}>{etiket}</a>
  );
  const qs = (k, o) => `/saatlik?${new URLSearchParams({ ...(k ? { kanal: k } : {}), ...(o === 'ciro' ? { olcu: 'ciro' } : {}) }).toString()}`;

  return (
    <>
      <h1 className="h1">Saatlik Satış Haritası</h1>
      <p className="sub" style={{ marginBottom: 12 }}>
        Siparişlerin hafta günü ve saate göre dağılımı (<b>Türkiye saati</b>, son 90 gün).
        Reklam saatlerini, kampanya başlangıcını ve müşteri yanıt vardiyasını buna göre planla.
        {meta?.length ? ` Kaynak: ${meta.map((m) => m.channel).join(', ')}.` : ''}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: '#a8a29e' }}>Kanal:</span>
        {chip(!kanal, qs('', olcu), 'Tümü')}
        {kanallar.map((k) => chip(kanal === k, qs(k, olcu), k))}
        <span style={{ fontSize: 12, color: '#a8a29e', marginLeft: 8 }}>Ölçü:</span>
        {chip(olcu === 'siparis', qs(kanal, 'siparis'), 'Sipariş adedi')}
        {chip(olcu === 'ciro', qs(kanal, 'ciro'), 'Ciro')}
      </div>

      {azVeri && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a', padding: '10px 14px' }}>
          <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>
            ⚠ Bu seçimde yalnız <b>{num(toplamSip)} sipariş</b> var. Saat bazlı dağılım gürültülü olabilir; yorum yaparken dikkatli ol.
          </p>
        </div>
      )}

      <div className="metrics">
        <div className="mc"><p className="l">En yoğun saat</p><p className="v">{hh(zirveSaat.h)}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{birim(zirveSaat.v)}</p></div>
        <div className="mc"><p className="l">En yoğun gün</p><p className="v" style={{ fontSize: 22 }}>{GUN[enIyiGun.g]}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>{birim(enIyiGun.v)}</p></div>
        <div className="mc"><p className="l">Altın 6 saat</p><p className="v" style={{ fontSize: 22 }}>{hh(pencere.bas)}–{hh((pencere.bas + 6) % 24)}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>satışın %{pencerePay.toFixed(0)}'i</p></div>
        <div className="mc"><p className="l">Ölü saatler</p><p className="v" style={{ fontSize: 22, color: '#a8a29e' }}>{olu.map(hh).join(' · ')}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>en düşük 3 saat</p></div>
      </div>

      {/* TAVSIYELER */}
      <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
        <h2 style={{ color: '#6d28d9' }}>Ne yapmalı?</h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#44403c', lineHeight: 1.85 }}>
          <li>
            <b>Reklam bütçesini {hh(pencere.bas)}–{hh((pencere.bas + 6) % 24)} arasına yığ.</b> Satışın
            %{pencerePay.toFixed(0)}'i bu 6 saatte oluşuyor. Google/Meta kampanyalarında reklam
            zamanlaması (ad scheduling) ile bu saatlerde teklifi artır, ölü saatlerde ({olu.map(hh).join(', ')}) kıs.
          </li>
          <li>
            <b>Kampanyayı {GUN[enIyiGun.g]} günü başlat.</b> En yoğun gün {GUN[enIyiGun.g]}
            ({birim(enIyiGun.v)}), en zayıf gün {GUN[enZayifGun.g]} ({birim(enZayifGun.v)}) —
            aradaki fark {enZayifGun.v ? (enIyiGun.v / enZayifGun.v).toFixed(1) : '—'} kat.
            İndirim/e-posta gönderimini yoğun günün sabahına kur ki gün içinde tam etkiyi görsün.
          </li>
          <li>
            <b>Gece alışverişi {gecePay >= 25 ? 'ciddi' : 'sınırlı'}:</b> siparişlerin %{gecePay.toFixed(0)}'i 22:00–02:00 arasında.
            {gecePay >= 25
              ? ' Gece saatlerinde biten "son fırsat" kampanyaları ve 22:00 push/e-posta gönderimi bu talebi yakalar.'
              : ' Gece kampanyasına yatırım yapmak yerine gündüz saatlerine odaklan.'}
          </li>
          <li>
            <b>Müşteri sorularına yanıt vardiyasını {hh(zirveSaat.h)} civarına kaydır.</b> Trendyol’da
            9 saat içinde yanıt satıcı puanını ve buybox şansını artırır; sorular en çok satışın yoğun
            olduğu saatlerde gelir.
          </li>
          <li>
            <b>Fiyat/stok değişikliklerini ölü saatlerde ({olu.map(hh).join(', ')}) yap.</b> Yoğun saatte yapılan
            fiyat güncellemesi, kampanya çakışması veya listeleme hatası doğrudan satış kaybettirir.
          </li>
          <li>
            <b>Hafta sonu payı %{haftaSonuPay.toFixed(0)}</b> — günlük ortalama hafta içi {birim(Math.round(hafta5Ort))},
            hafta sonu {birim(Math.round(hsOrt))}.
            {hsOrt > hafta5Ort * 1.1 ? ' Hafta sonu daha güçlü: bütçeyi Cmt-Paz’a kaydır.'
              : hsOrt < hafta5Ort * 0.9 ? ' Hafta içi daha güçlü: bütçeyi hafta içine yığ, hafta sonu kıs.'
              : ' Hafta içi ve hafta sonu dengeli; günlere göre ayrım yapmaya gerek yok.'}
          </li>
        </ol>
        <p className="sub" style={{ margin: '10px 0 0', fontSize: 12 }}>
          Not: Saatler Türkiye saatine göredir. Trendyol sipariş zaman damgası yerel saat olarak gelir ve
          panelde buna göre işlenir. İptal ve iade siparişler haritaya dahil edilmez.
          Kanallar farklı hacimlerde olduğu için <b>saat dağılımını (şekli)</b> kanal içinde karşılaştır,
          kanallar arası mutlak sayıları değil. Web sitesi verisi Shopify siparişlerinden, o yoksa
          Google Analytics satın alma olaylarından gelir (GA4 izleme kaybı nedeniyle biraz düşük olabilir).
        </p>
      </div>

      {/* ISI HARITASI */}
      <div className="card">
        <h2>Isı haritası · gün × saat</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          Koyu = yoğun. Zirve: <b>{GUN[zirveH.g]} {hh(zirveH.h)}</b> ({birim(zirveH.v)}). Kutucuğun üstüne gelince detay çıkar.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr>
                <th style={{ padding: '2px 6px' }}></th>
                {Array.from({ length: 24 }, (_, h) => (
                  <th key={h} style={{ padding: '2px 0', fontWeight: 400, color: '#a8a29e', minWidth: 22, textAlign: 'center' }}>{h}</th>
                ))}
                <th style={{ padding: '2px 8px', fontWeight: 400, color: '#a8a29e' }}>Toplam</th>
              </tr>
            </thead>
            <tbody>
              {GUN_KISA.map((g, gi) => (
                <tr key={g}>
                  <td style={{ padding: '2px 8px 2px 0', color: '#57534e', whiteSpace: 'nowrap', fontWeight: gi === enIyiGun.g ? 700 : 400 }}>{g}</td>
                  {hucre[gi].map((v, h) => (
                    <td key={h} title={`${GUN[gi]} ${hh(h)} · ${birim(v)}`}
                      style={{ background: renk(v), border: '1px solid #fff', height: 22, minWidth: 22,
                        color: v / enBuyukHucre > 0.55 ? '#fff' : '#78716c', textAlign: 'center', fontSize: 9.5 }}>
                      {v > 0 && v / enBuyukHucre > 0.35 ? Math.round(olcu === 'ciro' ? v / 1000 : v) : ''}
                    </td>
                  ))}
                  <td style={{ padding: '2px 8px', textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{birim(gunTop[gi])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 11, color: '#78716c' }}>
          <span>az</span>
          {RAMPA.map((c) => <span key={c} style={{ width: 22, height: 11, background: c, display: 'inline-block', border: '1px solid #fff' }} />)}
          <span>çok</span>
          {olcu === 'ciro' && <span style={{ marginLeft: 8 }}>Kutucuktaki sayı = bin ₺</span>}
        </div>
      </div>

      {/* SAAT PROFILI */}
      <div className="card">
        <h2>Gün içi profil · saat saat</h2>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 130, marginTop: 8 }}>
          {saatTop.map((v, h) => {
            const y = Math.max((v / Math.max(...saatTop, 1)) * 100, 1.5);
            const altin = h >= pencere.bas && h < pencere.bas + 6;
            return (
              <div key={h} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }} title={`${hh(h)} · ${birim(v)}`}>
                <div style={{ width: '100%', height: `${y}%`, background: altin ? '#1c5cab' : '#9ec5f4', borderRadius: '3px 3px 0 0' }} />
                <span style={{ fontSize: 9, color: h % 3 === 0 ? '#78716c' : 'transparent' }}>{h}</span>
              </div>
            );
          })}
        </div>
        <p className="sub" style={{ margin: '6px 0 0', fontSize: 12 }}>
          Koyu çubuklar en yoğun 6 saatlik pencere ({hh(pencere.bas)}–{hh((pencere.bas + 6) % 24)}).
        </p>
      </div>

      {/* KANAL KIYASI */}
      {!kanal && kanallar.length > 1 && (
        <div className="card">
          <h2>Kanallar ne zaman zirve yapıyor?</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kanal</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Sipariş</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Ciro</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Zirve saat</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Zirve gün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Gece payı (22-02)</th>
            </tr></thead>
            <tbody>
              {kanallar.map((k) => {
                const kr = all.filter((r) => r.channel === k);
                const sa = Array(24).fill(0), gu = Array(7).fill(0);
                let sip = 0, cir = 0;
                for (const r of kr) { sa[r.hour] += Number(r.orders || 0); gu[r.weekday] += Number(r.orders || 0); sip += Number(r.orders || 0); cir += Number(r.revenue || 0); }
                const zs = sa.indexOf(Math.max(...sa)), zg = gu.indexOf(Math.max(...gu));
                const gp = sip ? ([22, 23, 0, 1, 2].reduce((s, h) => s + sa[h], 0) / sip) * 100 : 0;
                return (
                  <tr key={k} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '7px 0', fontWeight: 600 }}>{k}</td>
                    <td style={{ textAlign: 'right' }}>{num(sip)}</td>
                    <td style={{ textAlign: 'right' }}>{tl(Math.round(cir))}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{hh(zs)}</td>
                    <td style={{ textAlign: 'right' }}>{GUN[zg]}</td>
                    <td style={{ textAlign: 'right', color: gp > 30 ? '#2563eb' : '#78716c' }}>%{gp.toFixed(0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

    </>
  );
}
