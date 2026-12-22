// Shopify Admin API istemcisi (sunucu tarafı). Kimlik: SHOPIFY_ADMIN_TOKEN ya da
// SHOPIFY_CLIENT_ID/SECRET (client credentials) — bundle-create route'u ile aynı yol.
// Hata mesajları ekranda gösterilmek üzere Türkçe ve açıklayıcıdır.

export const SHOP = process.env.SHOPIFY_SHOP || process.env.JUDGEME_SHOP || '';
export const API_VERSION = '2025-10';

export class ShopifyError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;       // no_config | auth | access_denied | graphql | network
    Object.assign(this, extra);
  }
}

export const shopifyAdminUrl = (path) => `https://${SHOP}/admin/${path}`;
export const gidNumber = (gid) => String(gid || '').split('/').pop();

export async function shopifyToken() {
  if (!SHOP) throw new ShopifyError('no_config', 'Shopify mağaza adresi tanımlı değil (SHOPIFY_SHOP).');
  if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN;
  if (!process.env.SHOPIFY_CLIENT_ID || !process.env.SHOPIFY_CLIENT_SECRET) {
    throw new ShopifyError('no_config', 'Shopify erişimi tanımlı değil: panel ortamında SHOPIFY_CLIENT_ID ve SHOPIFY_CLIENT_SECRET olmalı.');
  }
  let r;
  try {
    r = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify({
        client_id: process.env.SHOPIFY_CLIENT_ID,
        client_secret: process.env.SHOPIFY_CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
    });
  } catch (e) {
    throw new ShopifyError('network', `Shopify'a ulaşılamadı: ${e.message}`);
  }
  if (!r.ok) throw new ShopifyError('auth', `Shopify erişim anahtarı alınamadı (HTTP ${r.status}). SHOPIFY_CLIENT_ID/SECRET değerlerini kontrol et.`);
  const j = await r.json();
  if (!j.access_token) throw new ShopifyError('auth', 'Shopify erişim anahtarı boş döndü.');
  return j.access_token;
}

export async function shopifyGql(tok, query, variables) {
  let r;
  try {
    r = await fetch(`https://${SHOP}/admin/api/${API_VERSION}/graphql.json`, {
      method: 'POST', cache: 'no-store',
      headers: { 'X-Shopify-Access-Token': tok, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
  } catch (e) {
    throw new ShopifyError('network', `Shopify'a ulaşılamadı: ${e.message}`);
  }
  if (r.status === 401 || r.status === 403) throw new ShopifyError('auth', `Shopify isteği reddetti (HTTP ${r.status}).`);
  const d = await r.json().catch(() => null);
  if (!d) throw new ShopifyError('graphql', `Shopify beklenmeyen yanıt döndürdü (HTTP ${r.status}).`);
  if (d.errors) {
    const list = Array.isArray(d.errors) ? d.errors : [{ message: String(d.errors) }];
    const denied = list.find((e) => e?.extensions?.code === 'ACCESS_DENIED');
    if (denied) {
      const need = denied.extensions?.requiredAccess || denied.message;
      throw new ShopifyError('access_denied', `Shopify uygulamasının bu işlem için izni yok. Gereken: ${need}`, { requiredAccess: need });
    }
    throw new ShopifyError('graphql', list.map((e) => e.message).join(' · ').slice(0, 400));
  }
  return d.data;
}

// Uygulamanın mağazada sahip olduğu izinler (ör. write_draft_orders).
export async function shopifyScopes(tok) {
  const d = await shopifyGql(tok, '{ currentAppInstallation { accessScopes { handle } } }');
  return (d?.currentAppInstallation?.accessScopes || []).map((s) => s.handle);
}

const VARIANT_FIELDS = `id title sku price inventoryQuantity inventoryPolicy
  inventoryItem { tracked requiresShipping }
  product { id title status featuredImage { url } }`;

function mapVariant(v) {
  const vt = v.title && v.title !== 'Default Title' ? v.title : null;
  const comps = v.productVariantComponents?.nodes || [];
  return {
    // Set/paket (Shopify Bundles): siparişe kendisi değil bileşenleri satır olarak girer.
    requires_components: Boolean(v.requiresComponents),
    components: comps.filter((c) => c?.productVariant?.id).map((c) => ({ quantity: Number(c.quantity) || 1, ...mapVariant(c.productVariant) })),
    variant_id: v.id,
    product_id: v.product?.id || null,
    title: v.product?.title || '',
    variant_title: vt,
    sku: v.sku || null,
    price: v.price != null ? Number(v.price) : null,
    stock: v.inventoryQuantity ?? null,
    tracked: v.inventoryItem?.tracked ?? null,
    oversell: v.inventoryPolicy === 'CONTINUE',
    status: v.product?.status || null,
    image: v.product?.featuredImage?.url || null,
  };
}

// Proje formundaki ürün seçici için: yayındaki ürünlerin tüm varyantları.
export async function listShopifyVariants(tok) {
  const out = [];
  let cursor = null;
  for (let page = 0; page < 12; page += 1) {
    const d = await shopifyGql(tok, `query Varyantlar($cursor: String) {
      productVariants(first: 250, after: $cursor, query: "product_status:active") {
        pageInfo { hasNextPage endCursor }
        nodes { ${VARIANT_FIELDS} }
      }
    }`, { cursor });
    const pv = d?.productVariants;
    for (const v of pv?.nodes || []) out.push(mapVariant(v));
    if (!pv?.pageInfo?.hasNextPage) break;
    cursor = pv.pageInfo.endCursor;
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'tr'));
}

// Sipariş öncesi güncel durum (fiyat, stok, silinmiş mi). Bulunamayan kimlik null döner.
export async function getShopifyVariants(tok, ids) {
  if (!ids.length) return {};
  const d = await shopifyGql(tok, `query VaryantDurum($ids: [ID!]!) {
    nodes(ids: $ids) { ... on ProductVariant { ${VARIANT_FIELDS}
      requiresComponents
      productVariantComponents(first: 30) { nodes { quantity productVariant { ${VARIANT_FIELDS} } } }
    } }
  }`, { ids });
  const map = {};
  (d?.nodes || []).forEach((v, i) => { map[ids[i]] = v && v.id ? mapVariant(v) : null; });
  return map;
}
