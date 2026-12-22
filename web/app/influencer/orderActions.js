'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { isOwner } from '../../lib/supabase/owner';
import { SHOP, ShopifyError, shopifyToken, shopifyGql, shopifyScopes, getShopifyVariants } from '../../lib/shopify';
import {
  ORDERABLE, REQUIRED_SCOPE, buildOrderCall, defaultShipping, provinceName, resolveLines, sanitizeShipping, validateShipping,
} from '../../lib/influencerOrder';

// Onaylı başvuru → markanın kendi Shopify mağazasında (SHOPIFY_SHOP) influencer paketi siparişi.
// Bu dosya CANLI mağazaya yazar. Kurallar:
//  - Onay tek başına sipariş açmaz; yalnız panelde önizleme görülüp "oluştur"a basılınca çalışır.
//  - Başvuru başına tek sipariş: oluşturmadan önce satır veritabanında 'creating' olarak ayrılır.
//  - Müşteriye Shopify e-postası gitmez (taslakta zaten yok; siparişte sendReceipt kapalı).
//  - Onaylı başvuruda sipariş açılınca durum "Ürün gönderildi" olur; diğer durumlara dokunulmaz.

// 'order' = doğrudan gerçek sipariş (stok düşer) — Kerem'in kararı, 21 Kas 2026.
// 'draft' = Shopify taslak siparişi; yalnız INFLUENCER_ORDER_MODE=draft verilirse.
const MODE = process.env.INFLUENCER_ORDER_MODE === 'draft' ? 'draft' : 'order';

const MIGRATION_HINT = 'Veritabanında sipariş alanları yok: db/migrations/0045_application_shopify_order.sql henüz uygulanmamış.';

async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !(await isOwner(supabase))) return {};
  return { supabase, user };
}

async function loadApp(supabase, id) {
  const { data, error } = await supabase
    .from('campaign_applications')
    .select('*, campaigns(id,title,collab_type,products), influencers(id,full_name,email,phone,address,city,district,ig_handle,tt_handle)')
    .eq('id', id).maybeSingle();
  if (error || !data) return null;
  return data;
}

// Önizleme: Shopify'a hiçbir şey YAZMAZ. Gönderilecek gövdeyi ve engelleri döndürür.
async function prepare(supabase, appId, shippingIn, allowOversell) {
  const app = await loadApp(supabase, appId);
  if (!app) return { fatal: 'Başvuru bulunamadı.' };
  if (!('shopify_order_status' in app)) return { fatal: MIGRATION_HINT };
  const campaign = app.campaigns || {};
  const influencer = app.influencers || {};
  if (app.shopify_order_id || app.shopify_draft_order_id) return { fatal: `Bu başvuru için zaten sipariş var: ${app.shopify_order_name || ''}`.trim() };
  if (app.shopify_order_status === 'creating') return { fatal: 'Bu başvuru için sipariş oluşturma işlemi sürüyor ya da yarıda kalmış. Önce Shopify’da kontrol et.' };
  if (!ORDERABLE.includes(app.status)) return { fatal: 'Sipariş yalnız onaylanmış başvuru için açılabilir.' };

  const errors = [];
  const warnings = [];
  const defaults = defaultShipping({ app, influencer });
  const shipping = sanitizeShipping(shippingIn || defaults);
  if (!shippingIn && defaults.guessed) {
    warnings.push(`İl${shipping.district ? ' ve ilçe' : ''} adres metninden tahmin edildi (${[shipping.district, provinceName(shipping.province_code)].filter(Boolean).join(' / ')}). Kontrol et.`);
  }
  const ship = validateShipping(shipping, influencer.email);
  errors.push(...ship.errors);
  warnings.push(...ship.warnings);

  // Shopify: izin, para birimi, varyantların güncel durumu
  let tok = null;
  let currency = 'TRY';
  let variantMap = {};
  let shopifyOk = false;
  try {
    tok = await shopifyToken();
    const scopes = await shopifyScopes(tok);
    const need = REQUIRED_SCOPE[MODE];
    if (!scopes.includes(need)) {
      errors.push(`Shopify uygulamasında “${need}” izni yok; sipariş oluşturulamaz. Shopify Dev Dashboard’da panelin uygulamasına bu izni ekleyip yeni sürümü yayınla, sonra mağazada izni onayla.`);
    }
    const ids = (campaign.products || []).map((p) => p.variant_id).filter(Boolean);
    const [shop, vm] = await Promise.all([
      shopifyGql(tok, '{ shop { currencyCode } }'),
      getShopifyVariants(tok, ids),
    ]);
    currency = shop?.shop?.currencyCode || 'TRY';
    variantMap = vm;
    shopifyOk = true;
  } catch (e) {
    errors.push(e instanceof ShopifyError ? e.message : `Shopify hatası: ${e.message || e}`);
  }

  let lines = [];
  if (shopifyOk) {
    const r = resolveLines({ campaign, variantMap });
    lines = r.lines;
    errors.push(...r.errors);
    warnings.push(...r.warnings);
    for (const l of lines.filter((x) => x.short)) {
      const label = `${l.title}${l.variant_title ? ` — ${l.variant_title}` : ''}`;
      const msg = `Stok yetersiz: “${label}” için ${l.qty} adet gerekiyor, stokta ${l.stock} var.`;
      if (MODE === 'draft') warnings.push(`${msg} Taslak yine de oluşturulur; siparişe çevirirken stok eksiye düşebilir.`);
      else if (allowOversell) warnings.push(`${msg} “Stok yetersiz olsa da oluştur” seçili: stok eksiye düşecek.`);
      else errors.push(`${msg} Stok girilene kadar bekle ya da “Stok yetersiz olsa da oluştur”u işaretle.`);
    }
  }

  const call = buildOrderCall({ mode: MODE, app, campaign, influencer, shipping, phone: ship.phone, lines, currency, allowOversell });
  return {
    app, campaign, influencer, tok, call, errors, warnings, lines, shipping, currency,
    hasShort: lines.some((l) => l.short),
  };
}

function publicPreview(p) {
  return {
    ok: !p.errors.length,
    mode: MODE,
    shop: SHOP,
    campaignId: p.campaign.id || p.app.campaign_id,
    unmatched: p.errors.some((e) => e.includes('eski kayıt')),
    errors: p.errors,
    warnings: p.warnings,
    lines: p.lines,
    shipping: p.shipping,
    currency: p.currency,
    hasShort: p.hasShort,
    email: p.influencer.email || null,
    note: (p.call.variables.order || p.call.variables.input).note,
    tags: (p.call.variables.order || p.call.variables.input).tags,
    endpoint: `POST https://${SHOP}/admin/api/2025-10/graphql.json`,
    body: { query: p.call.query, variables: p.call.variables },
  };
}

export async function previewApplicationOrder(appId, shipping = null, allowOversell = false) {
  const { supabase } = await ctx();
  if (!supabase) return { fatal: 'Oturum yok ya da bu hesabın panele erişim yetkisi yok.' };
  const p = await prepare(supabase, Number(appId), shipping, !!allowOversell);
  if (p.fatal) return { fatal: p.fatal };
  return publicPreview(p);
}

export async function createApplicationOrder(appId, shipping, allowOversell = false) {
  const { supabase, user } = await ctx();
  if (!supabase) return { fatal: 'Oturum yok ya da bu hesabın panele erişim yetkisi yok.' };
  const id = Number(appId);
  const p = await prepare(supabase, id, shipping, !!allowOversell);
  if (p.fatal) return { fatal: p.fatal };
  if (p.errors.length) return publicPreview(p);

  // Tek sipariş kilidi: yalnız henüz sipariş açılmamış satır ayrılabilir.
  const now = new Date().toISOString();
  const { data: claimed, error: claimErr } = await supabase
    .from('campaign_applications')
    .update({ shopify_order_status: 'creating', shopify_order_created_at: now, shopify_order_by: user.id, shopify_order_error: null })
    .eq('id', id)
    .is('shopify_order_id', null)
    .is('shopify_draft_order_id', null)
    .or('shopify_order_status.is.null,shopify_order_status.eq.failed')
    .select('id');
  if (claimErr) return { fatal: `Sipariş kilidi alınamadı: ${claimErr.message}` };
  if (!claimed?.length) return { fatal: 'Bu başvuru için sipariş zaten oluşturulmuş ya da oluşturuluyor.' };

  const fail = async (message) => {
    await supabase.from('campaign_applications')
      .update({ shopify_order_status: 'failed', shopify_order_error: String(message).slice(0, 1000), updated_at: new Date().toISOString() })
      .eq('id', id);
    revalidatePath('/influencer/basvurular');
    return { ...publicPreview(p), ok: false, errors: [`Shopify siparişi oluşturmadı: ${message}`] };
  };

  let data;
  try {
    data = await shopifyGql(p.tok, p.call.query, p.call.variables);
  } catch (e) {
    // Shopify açıkça reddettiyse sipariş yoktur → yeniden denenebilir.
    if (e instanceof ShopifyError && e.code !== 'network') return fail(e.message);
    // Ağ hatası: sipariş oluşmuş olabilir. Kilit kalır; elle kontrol gerekir.
    await supabase.from('campaign_applications')
      .update({ shopify_order_error: `Yanıt alınamadı, sipariş oluşmuş olabilir: ${String(e.message || e).slice(0, 400)}` }).eq('id', id);
    revalidatePath('/influencer/basvurular');
    return { fatal: 'Shopify’dan yanıt alınamadı; sipariş oluşmuş olabilir. Shopify’da kontrol etmeden yeniden deneme. Başvuru kartındaki bağlantıyı kullan.' };
  }

  const res = data?.[p.call.mutation];
  const userErrors = res?.userErrors || [];
  const created = res?.order || res?.draftOrder;
  if (userErrors.length || !created?.id) {
    return fail(userErrors.map((u) => `${(u.field || []).join('.')}: ${u.message}`.replace(/^: /, '')).join(' · ') || 'Shopify boş yanıt döndürdü.');
  }

  const patch = {
    shopify_order_status: MODE,
    shopify_order_name: created.name,
    shopify_order_error: null,
    updated_at: new Date().toISOString(),
    ...(MODE === 'order' ? { shopify_order_id: created.id } : { shopify_draft_order_id: created.id }),
    // "Ürün gönder": onaylı başvuru sipariş açılınca "Ürün gönderildi" adımına geçer (Kerem, 22 Kas).
    ...(p.app.status === 'approved' ? { status: 'shipped', shipped_at: new Date().toISOString() } : {}),
  };
  const { error: saveErr } = await supabase.from('campaign_applications').update(patch).eq('id', id);
  revalidatePath('/influencer/basvurular');
  const total = created.totalPriceSet?.shopMoney;
  return {
    done: true, mode: MODE, name: created.name, id: created.id,
    total: total ? `${total.amount} ${total.currencyCode}` : null,
    saveError: saveErr ? `Sipariş oluştu (${created.name}) ama panele kaydedilemedi: ${saveErr.message}. Yeniden OLUŞTURMA; kart kilitli kalır, siparişi Shopify’da gör.` : null,
  };
}

// Yarıda kalan ('creating') işlemin kilidini kaldırır. Yalnız Shopify'da bu başvuru için
// sipariş OLMADIĞI elle doğrulandıktan sonra kullanılır.
export async function releaseOrderLock(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  await supabase.from('campaign_applications')
    .update({ shopify_order_status: 'failed', shopify_order_error: 'Kilit elle kaldırıldı.' })
    .eq('id', Number(formData.get('id')))
    .eq('shopify_order_status', 'creating')
    .is('shopify_order_id', null)
    .is('shopify_draft_order_id', null);
  revalidatePath('/influencer/basvurular');
}
