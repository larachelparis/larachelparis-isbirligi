import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';
import { ChannelLogo, CH } from './ChannelLogo';
import { fiyatEslestir } from '../../lib/urunEslesme';

export const dynamic = 'force-dynamic';

const n = (v) => (v == null ? null : Number(v));

// Bir kanal hücresi: BİZİM görünen fiyatımız + (buybox rakipteyse) kutuyu kazananın fiyatı + stok
function Cell({ price, listPrice, stock, salable = true, cheapest, dearest, rivalPrice, rivalName, rank }) {
  const lost = rank != null && rank > 1;
  if (price == null && rivalPrice == null) {
    return <td style={{ textAlign: 'right', color: '#d6d3d1', fontSize: 12 }}>satışta değil</td>;
  }
  const indirim = price != null && listPrice != null && listPrice > price;
  const oos = !stock;
  return (
    <td style={{ textAlign: 'right', whiteSpace: 'nowrap', padding: '7px 10px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
        {price != null ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {indirim && <s style={{ color: '#a8a29e', fontSize: 11 }}>{tl(listPrice)}</s>}
            <b style={{ fontSize: 13.5, color: cheapest ? '#16a34a' : dearest ? '#dc2626' : '#1c1917' }}>{tl(price)}</b>
          </span>
        ) : (
          <span style={{ fontSize: 12, color: '#a8a29e' }}>fiyatımız bilinmiyor</span>
        )}
        {/* Buybox rakipteyse: kutuyu kazananın fiyatı — müşterinin gördüğü budur */}
        {lost && rivalPrice != null && (
          <span style={{ fontSize: 10.5, color: '#dc2626', fontWeight: 600 }}>
            🏆 {tl(rivalPrice)} {rivalName ? `· ${String(rivalName).slice(0, 12)}` : ''} ({rank}. sıradayız)
          </span>
        )}
        <span style={{ fontSize: 11, color: !salable ? '#d97706' : oos ? '#dc2626' : '#78716c' }}>
          {!salable ? '⏸ pasif' : oos ? '⚠ stok yok' : `${num(stock)} adet`}
        </span>
      </div>
    </td>
  );
}

export default async function Fiyatlandirma() {
  const supabase = createClient();
  const [{ data: shop }, { data: ty }, { data: hb }, { data: hbb }] = await Promise.all([
    supabase.from('shopify_catalog').select('sku,barcode,title,price,compare_at_price,inventory,status'),
    supabase.from('products').select('barcode,title,sale_price,list_price,stock,approved,ty_buybox_price,ty_buybox_order,ty_our_price'),
    supabase.from('hb_listings').select('merchant_sku,hb_sku,title,price,stock,is_salable'),
    supabase.from('hb_buybox').select('hb_sku,our_rank,winner_name,winner_price'),
  ]);
  // Eşleştirme (barkod → SKU → başlık yedeği) ortak modülde; arşiv/aktif ikizler orada birleşir.
  const { rows: eslesen } = fiyatEslestir({ shop, ty, hb });
  const hbbBySku = {}; for (const b of hbb || []) if (b.hb_sku) hbbBySku[b.hb_sku] = b;

  // Trendyol: BİZİM görünen fiyatımız = ty_our_price (buybox API'sinden; sıra 1/2/3 ise bilinir).
  // Buybox rakipteyse ty_buybox_price kazananın fiyatıdır — ikisi de gösterilir.
  // sale_price = üstü çizili liste fiyatı (Trendyol kampanya indirimi uygular).
  const tyCell = (t) => {
    if (!t) return null;
    const rank = t.ty_buybox_order;
    const bb = n(t.ty_buybox_price);
    const our = n(t.ty_our_price) ?? (rank === 1 ? bb : null);
    const sale = n(t.sale_price);
    const list = our != null && sale != null && sale > our ? sale : null;
    return { price: our, list, stock: t.stock, salable: t.approved !== false,
      rank, rivalPrice: rank > 1 ? bb : null, rivalName: null };
  };

  // Hepsiburada: listing fiyatı = bizim görünen fiyatımız (1:1). Buybox rakipteyse kazananı da göster.
  const hbCell = (h) => {
    if (!h) return null;
    const b = h.hb_sku ? hbbBySku[h.hb_sku] : null;
    const rank = b?.our_rank ?? null;
    return { price: n(h.price), list: null, stock: h.stock, salable: h.is_salable !== false,
      rank, rivalPrice: rank > 1 ? n(b.winner_price) : null, rivalName: rank > 1 ? b.winner_name : null };
  };

  // Satırlar: ortak eşleştiriciden gelir (Shopify omurga + yalnız TY / yalnız HB olanlar)
  const rows = eslesen.map((r) => ({
    title: r.title, sku: r.sku, key: r.key || '',
    web: r.shop
      ? { price: n(r.shop.price), list: n(r.shop.compare_at_price), stock: r.shop.inventory,
          salable: r.shop.status === 'ACTIVE' }
      : null,
    ty: tyCell(r.ty),
    hb: hbCell(r.hb),
    esles: r.esles,
  }));

  // Kanallar arası fiyat farkı (en ucuz/en pahalı + fark %)
  for (const r of rows) {
    const ps = [['web', r.web?.price], ['ty', r.ty?.price], ['hb', r.hb?.price]].filter(([, p]) => p != null);
    if (ps.length >= 2) {
      const min = Math.min(...ps.map(([, p]) => p)), max = Math.max(...ps.map(([, p]) => p));
      r.cheapest = ps.find(([, p]) => p === min)[0];
      r.dearest = ps.find(([, p]) => p === max)[0];
      r.spread = min > 0 ? ((max - min) / min) * 100 : 0;
    } else r.spread = null;
  }
  rows.sort((a, b) => (b.spread ?? -1) - (a.spread ?? -1));

  const multi = rows.filter((r) => r.spread != null);
  const bigGap = multi.filter((r) => r.spread >= 25).length;
  const oosAny = rows.filter((r) => [r.web, r.ty, r.hb].some((c) => c && !c.stock)).length;

  // Kanal boşlukları: ürün bir kanalda satılıyor, diğerinde hiç yok (eksik listeleme fırsatı)
  const eksik = [
    { ad: "Web'de var, Trendyol'da yok", liste: rows.filter((r) => r.web && !r.ty) },
    { ad: "Web'de var, Hepsiburada'da yok", liste: rows.filter((r) => r.web && !r.hb) },
    { ad: "Pazaryerinde var, web sitesinde yok", liste: rows.filter((r) => !r.web && (r.ty || r.hb)) },
  ].filter((g) => g.liste.length);

  const th = { fontWeight: 400, color: '#a8a29e', textAlign: 'right', padding: '6px 10px', fontSize: 12 };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Fiyatlandırma</h1>
        <a href="/fiyatlandirma/esitle" style={{ marginLeft: 'auto', padding: '7px 14px', borderRadius: 9, border: '1px solid #e7e5e4', background: '#fff', color: '#292524', fontSize: 13, textDecoration: 'none' }}>⚖️ Fiyat eşitle</a>
      </div>
      <p className="sub" style={{ marginBottom: 16 }}>Her ürünün üç kanaldaki <b>bizim indirimli görünen satış fiyatımız</b> ve stok durumu. Üstü çizili = liste fiyatı. Buybox rakipteyse hücrede ayrıca <span style={{ color: '#dc2626' }}>🏆 kutuyu kazananın fiyatı</span> ve kaçıncı sırada olduğumuz görünür — müşterinin gördüğü o fiyattır. <span style={{ color: '#16a34a' }}>Yeşil = en ucuz kanalımız</span>, <span style={{ color: '#dc2626' }}>kırmızı = en pahalı</span>. "Fark" = <b>bizim</b> fiyatlarımızın kanallar arası açıklığı. <b>Ürün adına tıkla → fiyat geçmişi grafiği.</b></p>

      <div className="metrics">
        <div className="mc"><p className="l">Ürün</p><p className="v">{num(rows.length)}</p></div>
        <div className="mc"><p className="l">Çok kanallı</p><p className="v">{num(multi.length)}</p></div>
        <div className="mc" style={bigGap ? { borderColor: '#fca5a5', background: '#fef2f2' } : undefined}>
          <p className="l">Fiyat farkı ≥%25</p><p className="v" style={{ color: bigGap ? '#dc2626' : '#16a34a' }}>{num(bigGap)}</p>
        </div>
        <div className="mc" style={oosAny ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
          <p className="l">Bir kanalda stoksuz</p><p className="v" style={{ color: oosAny ? '#d97706' : '#16a34a' }}>{num(oosAny)}</p>
        </div>
      </div>

      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e7e5e4' }}>
                <th style={{ ...th, textAlign: 'left', minWidth: 220 }}>Ürün</th>
                {['web', 'trendyol', 'hb'].map((k) => {
                  const c = CH[k];
                  return (
                    <th key={k} style={{ ...th, textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: c.bg, padding: '5px 10px', borderRadius: 9 }}>
                        <ChannelLogo ch={k === 'trendyol' ? 'trendyol' : k} size={18} />
                        <span style={{ fontWeight: 600, color: c.c, fontSize: 12.5 }}>{c.ad}</span>
                      </div>
                    </th>
                  );
                })}
                <th style={{ ...th }}>Fark</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 10px 7px 0', maxWidth: 300 }}>
                    {r.key
                      ? <a href={`/fiyatlandirma/${encodeURIComponent(r.key)}`} style={{ fontSize: 13, color: '#2563eb' }}
                          title="Fiyat geçmişi grafiğini aç">{(r.title || '').split('/')[0].trim().slice(0, 46)}</a>
                      : <span style={{ fontSize: 13 }}>{(r.title || '').split('/')[0].trim().slice(0, 46)}</span>}
                    {r.sku && <span style={{ fontSize: 10.5, color: '#a8a29e', marginLeft: 6 }}>#{r.sku}</span>}
                    {(r.esles?.ty === 'baslik' || r.esles?.hb === 'baslik') && (
                      <span title="Barkod/SKU tutmadığı için ürün adıyla eşleştirildi — kontrol etmekte fayda var."
                        style={{ fontSize: 10, color: '#d97706', background: '#fffbeb', padding: '1px 6px',
                          borderRadius: 6, marginLeft: 6, whiteSpace: 'nowrap' }}>ad ile eşleşti</span>
                    )}
                  </td>
                  <Cell price={r.web?.price} listPrice={r.web?.list} stock={r.web?.stock} salable={r.web?.salable} cheapest={r.cheapest === 'web'} dearest={r.dearest === 'web'} />
                  <Cell price={r.ty?.price} listPrice={r.ty?.list} stock={r.ty?.stock} salable={r.ty?.salable}
                    rank={r.ty?.rank} rivalPrice={r.ty?.rivalPrice} rivalName={r.ty?.rivalName}
                    cheapest={r.cheapest === 'ty'} dearest={r.dearest === 'ty'} />
                  <Cell price={r.hb?.price} listPrice={r.hb?.list} stock={r.hb?.stock} salable={r.hb?.salable}
                    rank={r.hb?.rank} rivalPrice={r.hb?.rivalPrice} rivalName={r.hb?.rivalName}
                    cheapest={r.cheapest === 'hb'} dearest={r.dearest === 'hb'} />
                  <td style={{ textAlign: 'right', padding: '7px 10px', whiteSpace: 'nowrap' }}>
                    {r.spread == null ? <span style={{ color: '#d6d3d1', fontSize: 12 }}>—</span>
                      : <span style={{ fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 7,
                          background: r.spread >= 25 ? '#fef2f2' : r.spread >= 10 ? '#fffbeb' : '#f0fdf4',
                          color: r.spread >= 25 ? '#dc2626' : r.spread >= 10 ? '#d97706' : '#16a34a' }}>%{Math.round(r.spread)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {eksik.length > 0 && (
        <div className="card">
          <h2>Kanal boşlukları</h2>
          <p className="sub" style={{ margin: '0 0 10px' }}>Ürün bir kanalda satılıyor ama diğerinde hiç listelenmemiş. Bilinçli bir tercih değilse doğrudan ciro kaybı.</p>
          {eksik.map((g) => (
            <div key={g.ad} style={{ marginBottom: 10 }}>
              <p style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 600 }}>
                {g.ad} <span style={{ color: '#a8a29e', fontWeight: 400 }}>({g.liste.length})</span>
              </p>
              <p style={{ margin: 0, fontSize: 12, color: '#78716c', lineHeight: 1.7 }}>
                {g.liste.map((r) => (r.title || '').split('/')[0].split('–')[0].trim()).join(' · ')}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Eşleştirme sırası: Shopify <b>barkod</b> → Trendyol, Shopify <b>SKU/barkod</b> → Hepsiburada; tutmazsa <b>ürün adı</b> ile yedek eşleşme kurulur ve satırda <span style={{ color: '#d97706' }}>"ad ile eşleşti"</span> etiketi çıkar. Setlerin Shopify'da barkodu arşivlenmiş eski sürümde kaldığı için kimlik oradan devralınır, arşiv satırı tabloya alınmaz. <b>Trendyol'da görünen fiyat = buybox fiyatı</b> (Trendyol kampanya indirimi uygular; üstü çizili olan bizim liste fiyatımız). "buybox rakipte" etiketi varsa o fiyat bizim değil, kutuyu kazanan rakibindir. Fiyat/stok günlük senkronla tazelenir; hiçbir kanala yazma yapılmaz.</p>
    </>
  );
}
