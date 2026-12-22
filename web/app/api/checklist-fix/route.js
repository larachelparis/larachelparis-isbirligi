// Onaylı otomatik düzeltme: fixable='seo_meta' maddeler için ürünlerin SEO title/meta'sını
// Claude ile benzersizleştirip Shopify'a yazar (çalıştırma başına en fazla 15 ürün).
import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

const SHOP = 'd0yvpu-mf.myshopify.com';

async function shopifyToken() {
  const r = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.SHOPIFY_CLIENT_ID, client_secret: process.env.SHOPIFY_CLIENT_SECRET, grant_type: 'client_credentials' }),
  });
  if (!r.ok) throw new Error('Shopify token alınamadı — Vercel env: SHOPIFY_CLIENT_ID/SECRET');
  return (await r.json()).access_token;
}

async function gql(token, query, variables) {
  const r = await fetch(`https://${SHOP}/admin/api/2024-10/graphql.json`, {
    method: 'POST', headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const d = await r.json();
  if (d.errors) throw new Error(JSON.stringify(d.errors).slice(0, 200));
  return d.data;
}

export async function POST(req) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Giriş gerekli' }, { status: 401 });
  if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
  const { id } = await req.json();
  const { data: item } = await supabase.from('seo_checklist').select('*').eq('id', id).single();
  if (!item?.fixable) return Response.json({ error: 'Bu madde otomatik düzeltilemez' }, { status: 400 });

  try {
    const token = await shopifyToken();
    const d = await gql(token, `{ products(first: 100, query: "status:active") { nodes { id title seo { title description } } } }`);
    const prods = d.products.nodes;
    // sorunlular: seo title/desc boş, çok kısa/uzun veya birebir yinelenen
    const seen = {};
    prods.forEach((p) => { const k = (p.seo?.title || p.title).trim(); seen[k] = (seen[k] || 0) + 1; });
    const bad = prods.filter((p) => {
      const t = (p.seo?.title || '').trim(), m = (p.seo?.description || '').trim();
      return !t || !m || t.length < 30 || t.length > 65 || m.length < 50 || m.length > 165 || seen[(t || p.title).trim()] > 1;
    }).slice(0, 15);
    if (!bad.length) {
      await supabase.from('seo_checklist').update({ status: 'tamam', fix_log: `Kontrol edildi: sorunlu ürün kalmadı (${new Date().toLocaleDateString('tr-TR')})`, updated_at: new Date().toISOString() }).eq('id', id);
      return Response.json({ ok: true, fixed: 0, message: 'Sorunlu ürün kalmadı — madde tamam işaretlendi.' });
    }

    const ai = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2500,
        system: 'mineaderm (dermokozmetik) Shopify ürünleri için BENZERSİZ Türkçe SEO title (50-60 karakter, "| mineaderm" ile bitir) ve meta description (140-155 karakter, fayda + CTA) üret. SADECE JSON dizi döndür: [{"id":"gid...","t":"...","m":"..."}]',
        messages: [{ role: 'user', content: JSON.stringify(bad.map((p) => ({ id: p.id, urun: p.title, mevcutT: p.seo?.title || '', mevcutM: p.seo?.description || '' }))) }] }),
    });
    const txt = (await ai.json()).content?.[0]?.text || '';
    const list = JSON.parse(txt.match(/\[.*\]/s)?.[0] || '[]');

    let fixed = 0;
    for (const x of list) {
      if (!x.id || !x.t || !x.m) continue;
      await gql(token, `mutation($input: ProductInput!) { productUpdate(input: $input) { userErrors { message } } }`,
        { input: { id: x.id, seo: { title: x.t.slice(0, 70), description: x.m.slice(0, 160) } } });
      fixed++;
    }
    const log = `${fixed} ürünün SEO title/meta'sı güncellendi (${new Date().toLocaleDateString('tr-TR')}). Kalan varsa tekrar çalıştır.`;
    await supabase.from('seo_checklist').update({ status: fixed && bad.length <= fixed ? 'kismi' : item.status, fix_log: log, updated_at: new Date().toISOString() }).eq('id', id);
    return Response.json({ ok: true, fixed, message: log });
  } catch (e) {
    return Response.json({ error: String(e.message || e).slice(0, 200) }, { status: 500 });
  }
}
