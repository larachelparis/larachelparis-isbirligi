import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// Bu route CANLI Shopify mağazasına yazar. Güvenlik kuralları:
//  - Ürün her zaman TASLAK (DRAFT) oluşturulur; asla doğrudan yayına alınmaz.
//  - Yalnız kullanıcı panelde açıkça butona bastığında çalışır (ürün başına onay).
//  - Var olan hiçbir ürün değiştirilmez/silinmez; yalnız YENİ kayıt eklenir.
// Doğrulanmış mutation'lar (Shopify şema doğrulayıcısı): productCreate + productVariantsBulkUpdate.
// Gereken izinler: write_products, read_products.

const SHOP = process.env.SHOPIFY_SHOP || process.env.JUDGEME_SHOP;
const API = '2025-10';

async function token() {
  if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN;
  const r = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.SHOPIFY_CLIENT_ID,
      client_secret: process.env.SHOPIFY_CLIENT_SECRET,
      grant_type: 'client_credentials',
    }),
  });
  if (!r.ok) throw new Error('Shopify erişimi alınamadı — panel ortamında SHOPIFY_CLIENT_ID/SECRET tanımlı olmalı.');
  return (await r.json()).access_token;
}

async function gql(tok, query, variables) {
  const r = await fetch(`https://${SHOP}/admin/api/${API}/graphql.json`, {
    method: 'POST',
    headers: { 'X-Shopify-Access-Token': tok, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const d = await r.json();
  if (d.errors) throw new Error(JSON.stringify(d.errors).slice(0, 300));
  return d.data;
}

const M_CREATE = `mutation SetOlustur($product: ProductCreateInput!) {
  productCreate(product: $product) {
    product { id title handle status variants(first: 1) { nodes { id } } }
    userErrors { field message }
  }
}`;
const M_PRICE = `mutation VaryantFiyat($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkUpdate(productId: $productId, variants: $variants) {
    productVariants { id price sku }
    userErrors { field message }
  }
}`;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    if (!SHOP) return Response.json({ error: 'Mağaza adresi tanımlı değil.' }, { status: 500 });

    const b = await req.json();
    const baslik = (b.webBaslik || b.tyBaslik || '').trim();
    if (!baslik) return Response.json({ error: 'Başlık yok' }, { status: 400 });

    const tok = await token();

    const etiketler = ['set', 'bundle', ...String(b.anahtar || '').split(',').map((s) => s.trim()).filter(Boolean)]
      .slice(0, 10);
    const govde = [
      b.aciklamaHtml || '',
      b.kullanim ? `<p><strong>Kullanım:</strong> ${b.kullanim}</p>` : '',
      Array.isArray(b.bilesenler) && b.bilesenler.length
        ? `<p><strong>Set içeriği:</strong></p><ul>${b.bilesenler.map((x) => `<li>${x.ad}</li>`).join('')}</ul>`
        : '',
    ].join('\n');

    const d1 = await gql(tok, M_CREATE, {
      product: {
        title: baslik,
        descriptionHtml: govde,
        vendor: process.env.FIRM_NAME || 'Mineaderm',
        productType: 'Set',
        status: 'DRAFT',              // ASLA doğrudan yayına alma
        tags: etiketler,
        seo: { title: (b.metaBaslik || '').slice(0, 70), description: (b.metaAciklama || '').slice(0, 320) },
      },
    });
    const hata1 = d1?.productCreate?.userErrors || [];
    if (hata1.length) return Response.json({ error: hata1.map((e) => e.message).join(' · ') }, { status: 400 });

    const p = d1.productCreate.product;
    const varyantId = p?.variants?.nodes?.[0]?.id;

    // Fiyat + stok kodu varsayılan varyanta yazılır
    let fiyatUyari = null;
    if (varyantId && (b.setFiyat || b.stokKodu)) {
      const d2 = await gql(tok, M_PRICE, {
        productId: p.id,
        variants: [{
          id: varyantId,
          ...(b.setFiyat ? { price: String(b.setFiyat) } : {}),
          ...(b.stokKodu ? { inventoryItem: { sku: String(b.stokKodu).slice(0, 60) } } : {}),
        }],
      });
      const hata2 = d2?.productVariantsBulkUpdate?.userErrors || [];
      if (hata2.length) fiyatUyari = hata2.map((e) => e.message).join(' · ');
    }

    const id = String(p.id).split('/').pop();
    return Response.json({
      ok: true, id, baslik: p.title, handle: p.handle, durum: p.status,
      adminUrl: `https://${SHOP}/admin/products/${id}`,
      fiyatUyari,
    });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
