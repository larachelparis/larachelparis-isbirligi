import { createClient } from '../../lib/supabase/server';
import { num, tl } from '../../lib/ui';

export const dynamic = 'force-dynamic';

const AY_ADI = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// Sıralı yeşil rampa — açık = düşük, koyu = yüksek tekrar oranı
const RAMPA = ['#f3faf5', '#d3eedd', '#a8ddbd', '#74c795', '#41ab6b', '#1e7f47', '#0c5530'];
// Kozmetik/dermokozmetik dikey benchmark'ı (non-cumulative aylık tekrar oranı, 2026)
const BENCH = { 1: 23, 2: 18, 3: 14 };
const MAX_OFS = 12; // heatmap'te gösterilen ofset sayısı (m0..m11)
const SON_COHORT = 13;

const ayEtiket = (iso) => { const [y, m] = iso.split('-'); return `${AY_ADI[Number(m) - 1]} ${y.slice(2)}`; };
const ayIdx = (iso) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

export default async function Cohort({ searchParams }) {
  const supabase = createClient();
  const kanal = ['Trendyol', 'Web sitesi'].includes(searchParams?.kanal) ? searchParams.kanal : 'Tümü';
  const olcu = searchParams?.olcu === 'ltv' ? 'ltv' : 'tekrar';

  const { data: rowsAll } = await supabase.from('cohort_monthly').select('*').order('cohort_month').order('month_offset');
  const all = rowsAll || [];
  const kanallar = [...new Set(all.map((r) => r.channel))];

  if (!all.length) {
    return (<>
      <h1 className="h1">Cohort analizi</h1>
      <div className="card"><p className="sub">Veri henüz yok — haftalık senkron (sync_cohort.py) ilk çalışmasında dolacak.</p></div>
    </>);
  }

  const rows = all.filter((r) => r.channel === kanal);
  const simdiIdx = (() => { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); })();

  // cohort ayı -> { size, hucre: Map(ofset -> satır) }
  const cohortlar = new Map();
  for (const r of rows) {
    const c = cohortlar.get(r.cohort_month) || { size: r.cohort_size, hucre: new Map() };
    c.size = Math.max(c.size, r.cohort_size);
    c.hucre.set(r.month_offset, r);
    cohortlar.set(r.cohort_month, c);
  }
  const aylar = [...cohortlar.keys()].sort().slice(-SON_COHORT);

  // Hücre değerleri: tekrar % (non-cumulative) ve kümülatif ciro/müşteri
  const tekrarPct = (ay, ofs) => {
    const c = cohortlar.get(ay);
    const r = c?.hucre.get(ofs);
    if (!c?.size || !r) return null;
    return (100 * r.customers) / c.size;
  };
  const kumLtv = (ay, ofs) => {
    const c = cohortlar.get(ay);
    if (!c?.size) return null;
    let t = 0;
    for (let i = 0; i <= ofs; i++) t += Number(c.hucre.get(i)?.revenue || 0);
    return t / c.size;
  };
  const tamamlandi = (ay, ofs) => ayIdx(ay) + ofs < simdiIdx; // o ofset ayı bitti mi

  // --- içgörü metrikleri (yalnız TAMAMLANMIŞ ofset ayları) ---
  const ofsOrt = (ofs, sonN = 6) => {
    const v = aylar.filter((a) => tamamlandi(a, ofs) && cohortlar.get(a).size >= 5)
      .slice(-sonN).map((a) => tekrarPct(a, ofs)).filter((x) => x != null);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  const m1 = ofsOrt(1), m2 = ofsOrt(2), m3 = ofsOrt(3);

  // En iyi / en zayıf cohort (m1 bazında, tamamlanmış)
  const m1ler = aylar.filter((a) => tamamlandi(a, 1) && cohortlar.get(a).size >= 5)
    .map((a) => ({ a, v: tekrarPct(a, 1) })).filter((x) => x.v != null);
  const enIyi = m1ler.length ? m1ler.reduce((b, x) => (x.v > b.v ? x : b)) : null;
  const enZayif = m1ler.length ? m1ler.reduce((b, x) => (x.v < b.v ? x : b)) : null;

  // m1 trendi: son 3 tamamlanmış cohort vs önceki 3
  const son3 = m1ler.slice(-3), once3 = m1ler.slice(-6, -3);
  const ort = (l) => (l.length ? l.reduce((s, x) => s + x.v, 0) / l.length : null);
  const trendSon = ort(son3), trendOnce = ort(once3);

  // LTV: m3 ve m6 kümülatif ciro/müşteri (tamamlanmış cohortlar ortalaması)
  const ltvOrt = (ofs) => {
    const v = aylar.filter((a) => tamamlandi(a, ofs) && cohortlar.get(a).size >= 5)
      .slice(-6).map((a) => kumLtv(a, ofs)).filter((x) => x != null);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  const ltv0 = ltvOrt(0), ltv3 = ltvOrt(3), ltv6 = ltvOrt(6);

  const toplamMusteri = aylar.reduce((s, a) => s + (cohortlar.get(a)?.size || 0), 0);

  // Heatmap renk ölçeği: tekrar %'de m1+ hücrelerin maksimumuna göre; LTV'de tüm hücre max
  let maxV = 1;
  for (const a of aylar) for (let o = olcu === 'tekrar' ? 1 : 0; o < MAX_OFS; o++) {
    const v = olcu === 'tekrar' ? tekrarPct(a, o) : kumLtv(a, o);
    if (v != null && v > maxV) maxV = v;
  }
  const renk = (v) => (v == null || v <= 0 ? '#fafaf9' : RAMPA[Math.min(RAMPA.length - 1, Math.ceil((v / maxV) * (RAMPA.length - 1)))]);

  const benchDurum = (deger, hedef) => deger == null ? null : deger >= hedef ? 'iyi' : deger >= hedef * 0.6 ? 'orta' : 'zayif';
  const durumRenk = { iyi: '#16a34a', orta: '#d97706', zayif: '#dc2626' };

  const chip = (aktif, href, etiket) => (
    <a key={etiket} href={href} style={{ padding: '5px 12px', borderRadius: 16, border: `1px solid ${aktif ? '#2563eb' : '#e7e5e4'}`,
      background: aktif ? '#2563eb' : '#fff', color: aktif ? '#fff' : '#57534e', fontSize: 12.5, textDecoration: 'none' }}>{etiket}</a>
  );
  const qs = (k, o) => `/cohort?${new URLSearchParams({ ...(k !== 'Tümü' ? { kanal: k } : {}), ...(o === 'ltv' ? { olcu: 'ltv' } : {}) }).toString()}`;

  const m1Durum = benchDurum(m1, BENCH[1]);

  return (
    <>
      <h1 className="h1">Cohort analizi</h1>
      <p className="sub" style={{ marginBottom: 12 }}>
        Müşteriler <b>ilk satın alma ayına</b> göre gruplanır; her grubun sonraki aylardaki tekrar alımı izlenir.
        Müşteri sayılır, işlem değil — aynı ay 3 sipariş veren müşteri 1 kez sayılır.
        Web sitesi verisinde pazaryerinden akan siparişler hariçtir (çift sayma yok).
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: '#a8a29e' }}>Kanal:</span>
        {['Tümü', ...kanallar.filter((k) => k !== 'Tümü')].map((k) => chip(kanal === k, qs(k, olcu), k))}
        <span style={{ fontSize: 12, color: '#a8a29e', marginLeft: 8 }}>Ölçü:</span>
        {chip(olcu === 'tekrar', qs(kanal, 'tekrar'), 'Tekrar oranı %')}
        {chip(olcu === 'ltv', qs(kanal, 'ltv'), 'Kümülatif ciro / müşteri')}
      </div>

      <div className="metrics">
        <div className="mc"><p className="l">Yeni müşteri ({aylar.length} cohort)</p><p className="v">{num(toplamMusteri)}</p></div>
        <div className="mc"><p className="l">Ort. m1 tekrar oranı</p>
          <p className="v" style={{ color: m1Durum ? durumRenk[m1Durum] : undefined }}>{m1 != null ? `%${m1.toFixed(1)}` : '—'}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>kozmetik hedefi %{BENCH[1]}</p></div>
        <div className="mc"><p className="l">m1 trendi (son 3 vs önceki 3)</p>
          <p className="v" style={{ color: trendSon != null && trendOnce != null ? (trendSon >= trendOnce ? '#16a34a' : '#dc2626') : undefined }}>
            {trendSon != null && trendOnce != null ? `${trendSon >= trendOnce ? '▲' : '▼'} ${Math.abs(trendSon - trendOnce).toFixed(1)} puan` : '—'}</p></div>
        <div className="mc"><p className="l">Müşteri değeri (6 ayda)</p><p className="v">{ltv6 != null ? tl(Math.round(ltv6)) : '—'}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#a8a29e' }}>ilk ay {ltv0 != null ? tl(Math.round(ltv0)) : '—'}</p></div>
      </div>

      {/* BENCHMARK */}
      <div className="card">
        <h2>Kategori kıyası · dermokozmetik (2026)</h2>
        <table style={{ borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
            <th style={{ fontWeight: 400, padding: '4px 12px 4px 0' }}></th>
            <th style={{ fontWeight: 400, padding: '4px 14px', textAlign: 'right' }}>m1</th>
            <th style={{ fontWeight: 400, padding: '4px 14px', textAlign: 'right' }}>m2</th>
            <th style={{ fontWeight: 400, padding: '4px 14px', textAlign: 'right' }}>m3</th>
          </tr></thead>
          <tbody>
            <tr style={{ borderTop: '1px solid #f5f5f4' }}>
              <td style={{ padding: '6px 12px 6px 0', fontWeight: 600 }}>Sen ({kanal})</td>
              {[m1, m2, m3].map((v, i) => {
                const d = benchDurum(v, BENCH[i + 1]);
                return <td key={i} style={{ padding: '6px 14px', textAlign: 'right', fontWeight: 600, color: d ? durumRenk[d] : '#a8a29e' }}>
                  {v != null ? `%${v.toFixed(1)}` : '—'}</td>;
              })}
            </tr>
            <tr style={{ borderTop: '1px solid #f5f5f4', color: '#78716c' }}>
              <td style={{ padding: '6px 12px 6px 0' }}>Kozmetik benchmark</td>
              <td style={{ padding: '6px 14px', textAlign: 'right' }}>%{BENCH[1]}</td>
              <td style={{ padding: '6px 14px', textAlign: 'right' }}>%{BENCH[2]}</td>
              <td style={{ padding: '6px 14px', textAlign: 'right' }}>%{BENCH[3]}</td>
            </tr>
          </tbody>
        </table>
        <p className="sub" style={{ margin: '8px 0 0', fontSize: 12 }}>
          Son 6 tamamlanmış cohort ortalaması. Trendyol'da müşteri platforma sadıktır — kanal kıyasında site cohort'u gerçek marka sadakati sinyalidir.
        </p>
      </div>

      {/* TAVSIYELER */}
      <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
        <h2 style={{ color: '#6d28d9' }}>Ne yapmalı?</h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#44403c', lineHeight: 1.85 }}>
          {m1 != null && (
            <li>
              <b>En büyük sızıntı m0→m1:</b> 100 yeni müşterinin {Math.round(100 - m1)}'i ikinci ayda geri gelmiyor.
              {m1Durum === 'iyi'
                ? ' Kozmetik hedefinin üzerindesin — mevcut satın alma sonrası akışını koru ve m2-m3 kuyruğuna odaklan.'
                : ' Krem/serum 30-60 günde biter: ilk siparişten 25-40 gün sonra replenishment hatırlatması (e-posta + WhatsApp) kur. Bu paid media problemi değil, satın alma sonrası akış problemi.'}
            </li>
          )}
          {enIyi && enZayif && enIyi.a !== enZayif.a && (
            <li>
              <b>En iyi cohort {ayEtiket(enIyi.a)} (%{enIyi.v.toFixed(1)}), en zayıfı {ayEtiket(enZayif.a)} (%{enZayif.v.toFixed(1)}).</b>{' '}
              O aylarda ne farklıydı? Kampanya türü, indirim derinliği ve reklam kanalı karışımını karşılaştır —
              indirimle gelen cohort'lar genelde düşük tekrar oranı üretir.
            </li>
          )}
          {trendSon != null && trendOnce != null && trendSon < trendOnce - 1 && (
            <li>
              <b>⚠ m1 tekrar oranı düşüşte</b> (son 3 cohort ort. %{trendSon.toFixed(1)}, öncekiler %{trendOnce.toFixed(1)}).
              Yeni müşteri kalitesi bozuluyor olabilir: son aylarda değişen reklam hedeflemesi/indirim politikasını gözden geçir.
            </li>
          )}
          {ltv0 != null && ltv6 != null && (
            <li>
              <b>Müşteri değeri 6 ayda {tl(Math.round(ltv0))} → {tl(Math.round(ltv6))} ({(ltv6 / Math.max(ltv0, 1)).toFixed(2)}x).</b>{' '}
              Reklamda hedef CAC'ı ilk sipariş değerine değil bu rakama göre belirle — çarpan yüksekse ilk siparişte
              başabaş bile kârlıdır.
            </li>
          )}
          <li>
            <b>Haftalık ritim:</b> bu tabloya haftada bir bak; düşen cohort görürsen kanala böl, kaynağı bul,
            inflection noktası başına tek hedefli değişiklik yap ve 1-2 cohort sonra etkisini aynı tablodan doğrula.
          </li>
        </ol>
      </div>

      {/* HEATMAP */}
      <div className="card">
        <h2>{olcu === 'tekrar' ? 'Tekrar oranı % · cohort × ay' : 'Kümülatif ciro / müşteri · cohort × ay'}</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          Satır = ilk alım ayı. {olcu === 'tekrar'
            ? 'Hücre = cohortun o aydaki tekrar alım oranı (non-cumulative; m0 tanım gereği %100).'
            : 'Hücre = müşteri başına o aya kadar birikmiş ciro.'} Soluk hücreler henüz tamamlanmamış aylardır.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 11.5 }}>
            <thead>
              <tr>
                <th style={{ padding: '2px 8px', fontWeight: 400, color: '#a8a29e', textAlign: 'left' }}>Cohort</th>
                <th style={{ padding: '2px 8px', fontWeight: 400, color: '#a8a29e', textAlign: 'right' }}>Müşteri</th>
                {Array.from({ length: MAX_OFS }, (_, o) => (
                  <th key={o} style={{ padding: '2px 4px', fontWeight: 400, color: '#a8a29e', minWidth: 44, textAlign: 'center' }}>m{o}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {aylar.map((a) => {
                const c = cohortlar.get(a);
                return (
                  <tr key={a}>
                    <td style={{ padding: '2px 8px', color: '#57534e', whiteSpace: 'nowrap', fontWeight: 600 }}>{ayEtiket(a)}</td>
                    <td style={{ padding: '2px 8px', textAlign: 'right', color: '#78716c' }}>{num(c.size)}</td>
                    {Array.from({ length: MAX_OFS }, (_, o) => {
                      const gecerli = ayIdx(a) + o <= simdiIdx;
                      if (!gecerli) return <td key={o} style={{ background: '#fafaf9', border: '1px solid #fff', height: 26 }} />;
                      const v = olcu === 'tekrar' ? tekrarPct(a, o) : kumLtv(a, o);
                      const m0 = olcu === 'tekrar' && o === 0;
                      const bitti = tamamlandi(a, o);
                      const r = c.hucre.get(o);
                      const bas = olcu === 'tekrar'
                        ? (v != null ? `%${v.toFixed(0)}` : '·')
                        : (v != null ? num(Math.round(v)) : '·');
                      return (
                        <td key={o}
                          title={`${ayEtiket(a)} + ${o} ay · ${r ? `${num(r.customers)} müşteri · ${num(r.orders)} sipariş · ${tl(Math.round(r.revenue))}` : 'alım yok'}${bitti ? '' : ' · ay sürüyor'}`}
                          style={{ background: m0 ? '#e7e5e4' : renk(v), border: '1px solid #fff', height: 26, minWidth: 44,
                            textAlign: 'center', opacity: bitti ? 1 : 0.45,
                            color: !m0 && v != null && v / maxV > 0.55 ? '#fff' : '#57534e' }}>
                          {bas}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 11, color: '#78716c' }}>
          <span>düşük</span>
          {RAMPA.map((cl) => <span key={cl} style={{ width: 22, height: 11, background: cl, display: 'inline-block', border: '1px solid #fff' }} />)}
          <span>yüksek</span>
        </div>
        <p className="sub" style={{ margin: '10px 0 0', fontSize: 12 }}>
          Not: Trendyol sipariş API'si yalnız son ~4 ayı verdiği için geçmiş panelde haftalık birikir (Ağu 2026'dan
          itibaren) — ilk aylarda eski müşteriler "yeni" görünebilir, pencere zamanla derinleşir. Web sitesi verisi
          tam geçmişi kapsar. Hepsiburada dahil değildir (sipariş verisinde müşteri kimliği tutulmuyor).
          Küçük cohort'larda (&lt;10 müşteri) oranlar gürültülüdür. İptal/iade siparişler sayılmaz.
        </p>
      </div>
    </>
  );
}
