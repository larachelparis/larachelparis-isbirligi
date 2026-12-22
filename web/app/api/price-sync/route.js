import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { hbUpdatePrices, hbReady } from '../../../lib/hepsiburada';
import { applyPriceInventory } from '../../../lib/trendyol';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

// ONAYLI FİYAT EŞİTLEME — yalnızca panelden açıkça seçilip onaylanan değişiklikleri yazar.
// Kritik: Trendyol'da yazdığımız LİSTE fiyatıdır; müşterinin gördüğü fiyat = liste × kampanya oranı.
// Bu yüzden hedef görünen fiyata ulaşmak için liste = hedef / oran yazılır (oran = buybox / sale_price).
export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const TENANT = t?.id;

    const { changes } = await req.json();   // [{key, title, channel, target}]
    if (!Array.isArray(changes) || !changes.length) {
      return Response.json({ error: 'Uygulanacak değişiklik seçilmedi' }, { status: 400 });
    }
    if (changes.length > 40) {
      return Response.json({ error: 'Tek seferde en fazla 40 değişiklik uygulanabilir.' }, { status: 400 });
    }

    const { data: prods } = await supabase.from('products')
      .select('barcode,title,sale_price,list_price,stock,ty_buybox_price,ty_buybox_order,ty_our_price');
    const { data: hbs } = await supabase.from('hb_listings').select('merchant_sku,hb_sku,title,price');
    const { data: shop } = await supabase.from('shopify_catalog').select('sku,barcode');

    const skuToBarcode = {}; for (const s of shop || []) if (s.sku && s.barcode) skuToBarcode[String(s.sku).trim()] = String(s.barcode).trim();
    const tyByBc = {}; for (const p of prods || []) if (p.barcode) tyByBc[String(p.barcode).trim()] = p;
    const hbBySku = {}; for (const h of hbs || []) if (h.merchant_sku) hbBySku[String(h.merchant_sku).trim()] = h;

    const logs = [], results = [];
    const tyItems = [], tyMeta = [];
    const hbItems = [], hbMeta = [];

    for (const c of changes) {
      const key = String(c.key || '').trim();
      const target = Number(c.target);
      if (!key || !Number.isFinite(target) || target <= 0) {
        results.push({ key, channel: c.channel, ok: false, msg: 'Geçersiz hedef fiyat' }); continue;
      }

      if (c.channel === 'hepsiburada') {
        const h = hbBySku[key];
        if (!h) { results.push({ key, channel: c.channel, ok: false, msg: 'HB listing bulunamadı' }); continue; }
        // HB'de yazdığımız fiyat = müşterinin gördüğü fiyat (1:1)
        hbItems.push({ hepsiburadaSku: h.hb_sku, merchantSku: h.merchant_sku, price: Number(target.toFixed(2)) });
        hbMeta.push({ key, title: h.title || c.title, old: Number(h.price), target, written: Number(target.toFixed(2)) });
      } else if (c.channel === 'trendyol') {
        const bc = skuToBarcode[key] || key;
        const p = tyByBc[bc];
        if (!p) { results.push({ key, channel: c.channel, ok: false, msg: 'Trendyol ürünü bulunamadı' }); continue; }
        const sale = Number(p.sale_price);
        // BİZİM görünen fiyatımız (buybox rakipteyse bile) — buybox fiyatı rakibin olabilir
        const ours = Number(p.ty_our_price) || (p.ty_buybox_order === 1 ? Number(p.ty_buybox_price) : 0);
        if (!(sale > 0 && ours > 0)) {
          results.push({ key, channel: c.channel, ok: false,
            msg: 'Kendi görünen fiyatımız bilinmiyor (buybox 4+ sıra) — elle uygula' }); continue;
        }
        const ratio = ours / sale;                     // görünen = liste × kampanya oranı
        if (ratio <= 0.05 || ratio > 1.5) {
          results.push({ key, channel: c.channel, ok: false, msg: `Kampanya oranı güvenilmez (${ratio.toFixed(2)}) — elle uygula` }); continue;
        }
        const listPrice = Number((target / ratio).toFixed(2));   // yazılacak LİSTE fiyatı
        tyItems.push({ barcode: bc, quantity: Number(p.stock) || 0, salePrice: listPrice, listPrice });
        tyMeta.push({ key, title: p.title || c.title, old: ours, target, written: listPrice, ratio });
      } else {
        results.push({ key, channel: c.channel, ok: false, msg: 'Bu kanala yazma desteklenmiyor' });
      }
    }

    // --- Hepsiburada yaz ---
    if (hbItems.length) {
      if (!hbReady()) {
        hbMeta.forEach((m) => results.push({ ...m, channel: 'hepsiburada', ok: false, msg: 'HB kimlik bilgileri sunucuda yok' }));
      } else {
        try {
          const trackingId = await hbUpdatePrices(hbItems);
          hbMeta.forEach((m) => {
            results.push({ ...m, channel: 'hepsiburada', ok: true, msg: `Gönderildi (takip ${String(trackingId).slice(0, 8)})` });
            logs.push({ tenant_id: TENANT, product_key: m.key, title: m.title, channel: 'hepsiburada',
              old_price: m.old, new_price: m.target, written_price: m.written, status: 'ok',
              note: `trackingId ${trackingId}`, applied_by: user.email });
          });
        } catch (e) {
          hbMeta.forEach((m) => {
            results.push({ ...m, channel: 'hepsiburada', ok: false, msg: String(e.message).slice(0, 120) });
            logs.push({ tenant_id: TENANT, product_key: m.key, title: m.title, channel: 'hepsiburada',
              old_price: m.old, new_price: m.target, written_price: m.written, status: 'error',
              note: String(e.message).slice(0, 200), applied_by: user.email });
          });
        }
      }
    }

    // --- Trendyol yaz ---
    if (tyItems.length) {
      try {
        const batchId = await applyPriceInventory(tyItems);
        tyMeta.forEach((m) => {
          results.push({ ...m, channel: 'trendyol', ok: true,
            msg: `Liste ${m.written}₺ yazıldı → görünen ≈ ${m.target}₺ (kampanya oranı ${(m.ratio * 100).toFixed(0)}%)` });
          logs.push({ tenant_id: TENANT, product_key: m.key, title: m.title, channel: 'trendyol',
            old_price: m.old, new_price: m.target, written_price: m.written, status: 'ok',
            note: `batch ${batchId} · oran ${m.ratio.toFixed(3)}`, applied_by: user.email });
        });
      } catch (e) {
        tyMeta.forEach((m) => {
          results.push({ ...m, channel: 'trendyol', ok: false, msg: String(e.message).slice(0, 120) });
          logs.push({ tenant_id: TENANT, product_key: m.key, title: m.title, channel: 'trendyol',
            old_price: m.old, new_price: m.target, written_price: m.written, status: 'error',
            note: String(e.message).slice(0, 200), applied_by: user.email });
        });
      }
    }

    if (logs.length) await supabase.from('price_sync_log').insert(logs);
    return Response.json({ ok: true, results });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
