import { createClient } from '../../lib/supabase/server';
import { getMultibuy, kampanyaOnerisi, GUVENILIR } from '../../lib/multibuy';

export const dynamic = 'force-dynamic';

const n = (x) => Number(x || 0).toLocaleString('tr-TR');

export default async function CokluAlim() {
  const supabase = createClient();
  const m = await getMultibuy(supabase);
  const { rows, dagilim, toplamKalem, cokluKalem, genelOran, ortAdet, maxAdet, testAday } = m;

  const pay = (v) => (toplamKalem ? (v / toplamKalem) * 100 : 0);
  const guvenilirler = rows.filter((r) => r.siparis >= GUVENILIR);
  const azVeri = rows.filter((r) => r.siparis < GUVENILIR);
  const aday = testAday ? kampanyaOnerisi(testAday) : null;

  if (!toplamKalem) {
    return (
      <>
        <h1 className="h1">Çoklu Alım Analizi</h1>
        <div className="card">
          <p style={{ margin: 0, fontSize: 14, color: '#57534e' }}>
            Henüz adet verisi yok. Bu analiz Hepsiburada sipariş kalemlerinden beslenir —
            <b> sync_hepsiburada</b> çalıştıktan sonra dolar.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="h1">Çoklu Alım Analizi</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Aynı üründen tek siparişte kaç adet alınıyor. Çoklu alım oranı yüksek ürünler paket/kampanya
        (“X al Y öde”) için en uygun adaylardır — yeni müşteri bulmadan sepet başına adedi ve ciroyu büyütür.
      </p>

      <div className="metrics">
        <div className="mc">
          <p className="l">Çoklu alım oranı</p>
          <p className="v" style={{ color: genelOran >= 15 ? '#16a34a' : '#d97706' }}>%{genelOran}</p>
        </div>
        <div className="mc"><p className="l">Çoklu sipariş</p><p className="v">{n(cokluKalem)}<span style={{ fontSize: 13, color: '#a8a29e' }}>/{n(toplamKalem)}</span></p></div>
        <div className="mc"><p className="l">Ortalama adet</p><p className="v">{ortAdet}</p></div>
        <div className="mc"><p className="l">Tek siparişte en çok</p><p className="v">{maxAdet} adet</p></div>
      </div>

      {/* Adet dağılımı */}
      <div className="card">
        <h2>Sipariş başına adet dağılımı</h2>
        <p className="sub" style={{ margin: '0 0 12px' }}>Siparişlerin kaçında 1, 2 veya 3+ adet alınmış.</p>
        <div style={{ display: 'flex', height: 30, borderRadius: 8, overflow: 'hidden', marginBottom: 12 }}>
          <div style={{ width: `${pay(dagilim.tek)}%`, background: '#e7e5e4' }} title={`1 adet: ${dagilim.tek}`} />
          <div style={{ width: `${pay(dagilim.iki)}%`, background: '#60a5fa' }} title={`2 adet: ${dagilim.iki}`} />
          <div style={{ width: `${pay(dagilim.ucArti)}%`, background: '#16a34a' }} title={`3+ adet: ${dagilim.ucArti}`} />
        </div>
        {[
          ['1 adet', dagilim.tek, '#e7e5e4', 'tekli alım'],
          ['2 adet', dagilim.iki, '#60a5fa', '“2 al” kampanyasına yatkın'],
          ['3+ adet', dagilim.ucArti, '#16a34a', '“3 al 2 öde” için hazır talep'],
        ].map(([lbl, v, c, aciklama]) => (
          <div key={lbl} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13 }}>
            <span style={{ width: 11, height: 11, borderRadius: 3, background: c, flexShrink: 0 }} />
            <span style={{ fontWeight: 600, width: 62 }}>{lbl}</span>
            <span style={{ color: '#78716c', flex: 1 }}>{aciklama}</span>
            <span style={{ fontWeight: 600 }}>{n(v)}</span>
            <span style={{ color: '#a8a29e', width: 52, textAlign: 'right' }}>%{Math.round(pay(v) * 10) / 10}</span>
          </div>
        ))}
      </div>

      {/* Test adayı */}
      {testAday ? (
        <div className="card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
          <h2 style={{ color: '#1d4ed8' }}>🎯 Kampanya testi için en uygun ürün</h2>
          <p style={{ margin: '2px 0 6px', fontSize: 15, fontWeight: 600, color: '#1c1917' }}>{testAday.urun}</p>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13, marginBottom: 10 }}>
            <div><p style={{ margin: 0, color: '#a8a29e', fontSize: 11.5 }}>Sipariş</p><p style={{ margin: 0, fontWeight: 700 }}>{testAday.siparis}</p></div>
            <div><p style={{ margin: 0, color: '#a8a29e', fontSize: 11.5 }}>Çoklu alım</p><p style={{ margin: 0, fontWeight: 700 }}>{testAday.coklu} sipariş · %{testAday.coklu_oran}</p></div>
            <div><p style={{ margin: 0, color: '#a8a29e', fontSize: 11.5 }}>Ort. adet</p><p style={{ margin: 0, fontWeight: 700 }}>{testAday.ort_adet}</p></div>
            <div><p style={{ margin: 0, color: '#a8a29e', fontSize: 11.5 }}>Önerilen</p><p style={{ margin: 0, fontWeight: 700, color: '#1d4ed8' }}>{aday}</p></div>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#1e40af', background: '#dbeafe', borderRadius: 8, padding: '8px 11px' }}>
            <b>Neden bu ürün?</b> Aday seçilirken yalnız orana bakılmaz — çoklu alımın <b>fiilen en çok gerçekleştiği</b> ürün seçilir.
            Yüksek oranlı ama az siparişli bir ürün ({GUVENILIR}’dan az) sonucu ölçmeye yetmez; bu üründe {testAday.siparis} sipariş var,
            yani kampanya sonrası değişimi güvenle okuyabilirsin.
          </p>
        </div>
      ) : (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <h2 style={{ color: '#92400e' }}>Test için yeterli hacim yok</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
            Hiçbir üründe {GUVENILIR}+ Hepsiburada siparişi yok. Kampanya kararı için hacim birikmesini bekle —
            Trendyol tarafında adet verisi API’de gelmediği için orada ölçüm yapılamıyor.
          </p>
        </div>
      )}

      {/* Ürün tablosu */}
      <div className="card">
        <h2>Ürün bazında çoklu alım</h2>
        <p className="sub" style={{ margin: '0 0 10px' }}>
          En az 3 siparişi olan ürünler. Güvenilir örneklem ({GUVENILIR}+ sipariş) üstte;
          altındakiler <b>Az veri</b> — oranları yanıltıcı olabilir, kampanya kararına dayanak yapılmamalı.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
            <thead>
              <tr style={{ color: '#a8a29e', textAlign: 'left' }}>
                <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Sipariş</th>
                <th style={{ fontWeight: 400, textAlign: 'right', width: 120 }}>Çoklu oran</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Ort. adet</th>
                <th style={{ fontWeight: 400, textAlign: 'right' }}>Maks</th>
                <th style={{ fontWeight: 400, textAlign: 'right', width: 132 }}>Öneri</th>
              </tr>
            </thead>
            <tbody>
              {guvenilirler.map((r, i) => (
                <tr key={`g${i}`} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '8px 0', maxWidth: 330 }}>{r.urun}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{r.siparis}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                      <span style={{ width: 46, height: 6, background: '#f5f5f4', borderRadius: 3, overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${Math.min(100, r.coklu_oran)}%`, background: r.coklu_oran >= 30 ? '#16a34a' : '#2563eb' }} />
                      </span>
                      <b style={{ color: r.coklu_oran >= 30 ? '#16a34a' : r.coklu_oran > 0 ? '#2563eb' : '#a8a29e' }}>%{r.coklu_oran}</b>
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{r.ort_adet}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{r.max_adet}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="chip" style={{ background: r.coklu_oran >= 20 ? '#dcfce7' : '#f5f5f4', color: r.coklu_oran >= 20 ? '#15803d' : '#78716c' }}>{kampanyaOnerisi(r)}</span>
                  </td>
                </tr>
              ))}
              {azVeri.length > 0 && (
                <tr><td colSpan={6} style={{ padding: '12px 0 4px', fontSize: 11.5, fontWeight: 600, color: '#a8a29e', borderTop: '1px solid #e7e5e4' }}>
                  AZ VERİ · {GUVENILIR} siparişin altında
                </td></tr>
              )}
              {azVeri.map((r, i) => (
                <tr key={`a${i}`} style={{ borderTop: '1px solid #f5f5f4', color: '#a8a29e' }}>
                  <td style={{ padding: '8px 0', maxWidth: 330 }}>{r.urun}</td>
                  <td style={{ textAlign: 'right' }}>{r.siparis}</td>
                  <td style={{ textAlign: 'right' }}>%{r.coklu_oran}</td>
                  <td style={{ textAlign: 'right' }}>{r.ort_adet}</td>
                  <td style={{ textAlign: 'right' }}>{r.max_adet}</td>
                  <td style={{ textAlign: 'right' }}><span className="chip" style={{ background: '#f5f5f4', color: '#a8a29e' }}>Az veri</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Yorum & sınırlar */}
      <div className="card" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
        <h2 style={{ color: '#5b21b6' }}>🧠 Nasıl okunmalı</h2>
        <ol style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 13.5, color: '#44403c', lineHeight: 1.7 }}>
          <li><b>Genel oran %{genelOran}.</b> {genelOran >= 15
            ? 'Çoklu alım güçlü — paket kampanyası hazır talebi karşılar, sepet başına adedi doğrudan büyütür.'
            : 'Çoklu alım düşük. İki okuma mümkün: ürünler tekli tüketiliyor olabilir ya da müşteriye hiç paket teklif edilmediği için çoklu alım hiç oluşmamıştır. İkincisi test edilmeden bilinemez.'}</li>
          <li><b>Tüketilen ürünler (şampuan, tonik, serum) çoklu alıma en yatkındır</b> — bitince yeniden alınır. Set/kutu ürünlerde çoklu alım beklenmez, orada kampanya yerine fiyat/konumlandırma çalışılır.</li>
          <li><b>3+ adet alımı olan ürünlerde “3 al 2 öde”</b>, yalnız 2 adet görülenlerde <b>“2. üründe indirim”</b> daha isabetli. Talep hangi adette varsa kampanya o adede kurulmalı.</li>
          <li><b>Ölçüm:</b> kampanyayı tek üründe başlat, çoklu alım oranını ve sepet ortalamasını 3–4 hafta izle. Aynı dönemde başka değişiklik yapma, yoksa etkiyi ayırt edemezsin.</li>
        </ol>
        <p className="sub" style={{ margin: '10px 0 0', fontSize: 12 }}>
          Kaynak: Hepsiburada sipariş kalemleri — kalem bazlı adet veren tek kanal. Trendyol ve Shopify API’leri
          sipariş kalemi adedini vermediği için o kanallar bu analize girmiyor; oranı marka geneli için gösterge kabul et.
          Kampanya hiçbir kanala otomatik uygulanmaz, onayınla açılır.
        </p>
      </div>
    </>
  );
}
