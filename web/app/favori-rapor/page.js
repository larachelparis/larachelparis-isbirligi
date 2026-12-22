import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';
import UploadReport from './UploadReport';
import PrintButton from './PrintButton';
import Collapsible from '../Collapsible';

export const dynamic = 'force-dynamic';

export default async function FavoriRapor() {
  const supabase = createClient();
  const { data: products } = await supabase
    .from('products')
    .select('id,title,barcode,category,ty_views,ty_seller_views,ty_add_to_cart,ty_gross_orders,ty_conversion_rate,ty_active_favorite,ty_favorite_count,ty_report_synced_at')
    .order('ty_views', { ascending: false, nullsFirst: false });

  const withData = (products || []).filter((p) => p.ty_views != null || p.ty_gross_orders != null);
  const sum = (k) => withData.reduce((s, p) => s + Number(p[k] || 0), 0);
  const totViews = sum('ty_views'), totCart = sum('ty_add_to_cart'), totOrders = sum('ty_gross_orders');
  const funnelCR = totViews ? (totOrders / totViews * 100) : null;
  const cartRate = totViews ? (totCart / totViews * 100) : null;
  const lastSync = withData.map((p) => p.ty_report_synced_at).filter(Boolean).sort().pop();
  const daysAgo = lastSync ? Math.floor((Date.now() - new Date(lastSync).getTime()) / 86400000) : null;
  const stale = daysAgo != null && daysAgo >= 7;
  const noData = withData.length === 0;

  const lowConv = withData.filter((p) => p.ty_views >= 500 && p.ty_conversion_rate != null && p.ty_conversion_rate < 1.5)
    .sort((a, b) => b.ty_views - a.ty_views);

  const fmtPct = (v) => v == null ? '—' : `%${Number(v).toFixed(1)}`;

  // Kategoriye göre grupla; grupları toplam görüntülenmeye, grup içini de görüntülenmeye göre sırala.
  // (Gelin aksesuarı fiyat listesindeki kategori-gruplu + kodlu + yazdırılabilir düzenin aynısı;
  //  orada sıralama SKU'ya göreydi, burada raporun ölçüsü görüntülenme olduğu için ona göre.)
  const gruplar = (() => {
    const m = new Map();
    for (const p of withData) {
      const k = (p.category || 'Diğer').trim() || 'Diğer';
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(p);
    }
    return [...m.entries()]
      .map(([kat, list]) => {
        const l = [...list].sort((a, b) => Number(b.ty_views || 0) - Number(a.ty_views || 0));
        return { kat, list: l, views: l.reduce((s, x) => s + Number(x.ty_views || 0), 0) };
      })
      .sort((a, b) => b.views - a.views);
  })();

  const bugun = new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h1 className="h1" style={{ margin: 0 }}>Favori Görüntülenme Raporu</h1>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {!noData && <PrintButton />}
          <UploadReport />
        </div>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>
        Ürün başına görüntülenme, sepete eklenme ve satışa dönüş oranı (Trendyol API'de yok — Excel ile yüklenir).
        {lastSync && <> Son yükleme: {new Date(lastSync).toLocaleDateString('tr-TR')} ({daysAgo === 0 ? 'bugün' : `${daysAgo} gün önce`}).</>}
      </p>

      {stale && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: '#92400e', fontWeight: 600 }}>🔄 Rapor {daysAgo} günlük — yeniden yüklemende fayda var.</span>
        </div>
      )}

      <Collapsible icon="📥" title="Excel raporu nasıl indirilir?" accent="#0891b2"
        summary="Trendyol panelinden — tüm raporlar için geçerli" badge="adımlar" defaultOpen={noData}>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, color: '#0c4a6e', lineHeight: 1.8 }}>
          <li><a href="https://partner.trendyol.com/" target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>partner.trendyol.com</a> → satıcı paneline giriş yap.</li>
          <li>Sol menüden <b>Raporlar</b>'a gir, <b>istediğin raporu seç</b> (Favori &amp; Görüntülenme, Satış, Kampanya, İndirim, Kupon, Ürün/Satıcı Değerlendirmeleri, Satıcı Puanı…).</li>
          <li>Üstteki filtrelerden <b>ülke (Türkiye)</b> + <b>tarih aralığını</b> seç (örn. son 30 gün).</li>
          <li>Sağ üstteki <b>Excel'e Aktar / Excel ile indir</b> butonuna bas.</li>
          <li>İnen <b>.xlsx</b> dosyasını yukarıdaki <b>"Excel yükle"</b> butonuyla yükle.</li>
        </ol>
        <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#0369a1' }}>
          <b>Akıllı yükleme:</b> tek buton tüm rapor tiplerini <b>otomatik tanır</b> ve doğru yere işler — Favori &amp; Görüntülenme + Satış → ürünlere; Kampanya/İndirim/Kupon → <a href="/kampanya-indirim" style={{ color: '#2563eb' }}>Kampanya &amp; İndirim</a>. Her yüklemede yeniler eklenir/güncellenir, eskiler silinmez. Haftada bir tazele. <b>Not:</b> Ürün yorumları artık her gün otomatik çekiliyor — yorum Excel'i yüklemek gerekmez.
        </p>
      </Collapsible>

      <Collapsible icon="💡" title="Bu rapor ne anlatır + tavsiyeler" accent="#16a34a"
        summary="satış hunisi: görüntülenme → sepet → sipariş" badge="bilgi">
        <p style={{ margin: '0 0 8px', fontSize: 13.5, color: '#57534e' }}>
          <b>Satış hunisi:</b> ürün kaç kez <b>görüntülendi</b> → kaçı <b>sepete eklendi</b> → kaçı <b>siparişe</b> döndü. <b>Dönüşüm oranı</b> = sipariş ÷ görüntülenme.
        </p>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#57534e', lineHeight: 1.7 }}>
          <li><b>Çok görüntülenip az satan</b> (düşük dönüşüm) = trafik var ama ikna yok → fiyat, görsel, başlık, yorum veya buybox sorunu.</li>
          <li><b>Çok sepete eklenip az sipariş</b> = son anda vazgeçiliyor → genelde fiyat/kargo/buybox engeli.</li>
          <li><b>Yüksek favori + düşük satış</b> = ilgi var, tetikleyici lazım → flaş indirim / kampanya.</li>
        </ul>
        {lowConv.length > 0 && (
          <p style={{ margin: '10px 0 0', fontSize: 13.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px' }}>
            <b>⚠ Şu an {lowConv.length} ürün</b> çok görüntülenip az satıyor (dönüşüm &lt;%1.5): {lowConv.slice(0, 5).map((p) => p.title.split('/')[0].trim().slice(0, 22)).join(', ')}{lowConv.length > 5 ? '…' : ''}. Önce bunların fiyat/görsel/başlığını gözden geçir.
          </p>
        )}
      </Collapsible>

      {noData ? (
        <div className="card"><p className="sub">Henüz rapor yüklenmedi. Yukarıdaki adımlarla Trendyol'dan Excel indirip yükle.</p></div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Toplam görüntülenme</p><p className="v">{num(totViews)}</p></div>
            <div className="mc"><p className="l">Sepete eklenme</p><p className="v">{num(totCart)} <span style={{ fontSize: 12, color: '#78716c' }}>{fmtPct(cartRate)}</span></p></div>
            <div className="mc"><p className="l">Brüt sipariş</p><p className="v">{num(totOrders)}</p></div>
            <div className="mc"><p className="l">Satışa dönüş (huni)</p><p className="v" style={{ color: '#16a34a' }}>{fmtPct(funnelCR)}</p></div>
          </div>

          {/* Yalnız yazdırmada görünen başlık */}
          <div className="sadece-yazdir" style={{ display: 'none', marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #000' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <b style={{ fontSize: 16 }}>Favori &amp; Görüntülenme Raporu</b>
              <span style={{ fontSize: 12 }}>{bugun}</span>
            </div>
            <span style={{ fontSize: 11 }}>
              {num(withData.length)} ürün · {num(totViews)} görüntülenme · {num(totOrders)} brüt sipariş · huni {fmtPct(funnelCR)}
            </span>
          </div>

          <div className="card rapor-tablo">
            {gruplar.map(({ kat, list, views }) => (
              <div key={kat} style={{ marginBottom: 14, breakInside: 'avoid' }}>
                <p style={{ margin: '4px 0 4px', fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: 0.4, color: '#57534e' }}>
                  {kat} <span style={{ fontWeight: 400, color: '#a8a29e' }}>({list.length} ürün · {num(views)} görüntülenme)</span>
                </p>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 110 }}>Kod</th>
                      <th>Ürün</th>
                      <th className="right">Görüntülenme</th>
                      <th className="right">Sepete eklenme</th>
                      <th className="right">Brüt sipariş</th>
                      <th className="right">Dönüşüm</th>
                      <th className="right">❤ Aktif favori</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11.5, color: '#78716c', whiteSpace: 'nowrap' }}>
                          {p.barcode || '—'}
                        </td>
                        <td><a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{p.title.split('/')[0].trim().slice(0, 38)}</a></td>
                        <td className="right">{num(p.ty_views)}</td>
                        <td className="right">{num(p.ty_add_to_cart)}</td>
                        <td className="right">{num(p.ty_gross_orders)}</td>
                        <td className="right" style={{ color: p.ty_conversion_rate >= 3 ? '#16a34a' : p.ty_conversion_rate < 1 ? '#dc2626' : '#78716c', fontWeight: 500 }}>{fmtPct(p.ty_conversion_rate)}</td>
                        <td className="right" style={{ color: '#78716c' }}>{num(p.ty_active_favorite ?? p.ty_favorite_count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Yazdırma düzeni: menü/kontroller gizlenir, A4'e sığar, kategori grupları sayfa arasında bölünmez */}
      <style>{`
        .sadece-yazdir { display: none; }
        @media print {
          .sidebar, .no-print, form, button { display: none !important; }
          .main { padding: 0 !important; }
          body { background: #fff !important; }
          .sadece-yazdir { display: block !important; }
          .card { border: none !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .h1, .sub { display: none !important; }
          .rapor-tablo, .rapor-tablo * {
            color: #000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .rapor-tablo table { font-size: 10.5px !important; width: 100%; border-collapse: collapse; }
          .rapor-tablo th, .rapor-tablo td { padding: 2px 4px !important; border-bottom: 1px solid #ddd; }
          .rapor-tablo a { text-decoration: none !important; }
          .rapor-tablo > div { break-inside: avoid; page-break-inside: avoid; }
          thead { display: table-header-group; }
        }
        @page { size: A4 portrait; margin: 12mm; }
      `}</style>
    </>
  );
}
