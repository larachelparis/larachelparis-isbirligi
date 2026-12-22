import { shopifyToken, shopifyGql } from './shopify';

// AI rotaları için: Shopify kimliği olan ürünlerin açıklamasını, türünü ve etiketlerini getirir.
// Hata olursa sessizce boş döner (AI yine ürün başlığıyla çalışır).
const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export async function productDetails(ids) {
  if (!ids.length) return {};
  try {
    const tok = await shopifyToken();
    const d = await shopifyGql(tok, `query UrunBilgi($ids: [ID!]!) {
      nodes(ids: $ids) { ... on Product { id title productType tags descriptionHtml } }
    }`, { ids });
    const map = {};
    for (const p of d?.nodes || []) {
      if (p?.id) map[p.id] = { type: p.productType, tags: (p.tags || []).slice(0, 15), desc: strip(p.descriptionHtml).slice(0, 1500) };
    }
    return map;
  } catch {
    return {};
  }
}

export const productIds = (products) => [...new Set(products.map((p) => p.product_id).filter((id) => /^gid:\/\/shopify\/Product\/\d+$/.test(id || '')))];
