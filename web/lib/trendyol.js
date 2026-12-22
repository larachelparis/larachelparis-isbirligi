const S = process.env.TRENDYOL_SELLER_ID;
const AUTH = 'Basic ' + Buffer.from(`${process.env.TRENDYOL_API_KEY}:${process.env.TRENDYOL_API_SECRET}`).toString('base64');
const H = () => ({ Authorization: AUTH, 'User-Agent': `${S} - SelfIntegration`, 'Content-Type': 'application/json' });

// Product v2: the approved list is per content; barcode/price/stock/locked live in variants[].
async function getApproved(query) {
  const r = await fetch(`https://apigw.trendyol.com/integration/product/sellers/${S}/products/approved?${query}`, { headers: H() });
  const d = await r.json();
  if (!r.ok) throw new Error(d.errors ? JSON.stringify(d.errors) : `HTTP ${r.status}`);
  return d;
}

export async function fetchAllProducts() {
  const all = [];
  for (let page = 0; ; page++) {
    const d = await getApproved(`page=${page}&size=100`);
    for (const c of d.content || []) for (const v of c.variants || []) all.push({ c, v });
    if (page >= (d.totalPages || 1) - 1) break;
  }
  return all.map(({ c, v }) => ({
    barcode: v.barcode, title: c.title, category: c.category?.name,
    salePrice: Number(v.price?.salePrice), listPrice: Number(v.price?.listPrice), quantity: Number(v.stock?.quantity),
    // v2 has no hasActiveCampaign; v1 always returned the same value as onSale there
    locked: !!v.locked, hasActiveCampaign: !!v.onSale,
  }));
}

const round2 = (n) => Math.round(n * 100) / 100;
function applyOp(cur, op) {
  if (!op) return cur;
  const v = Number(op.value);
  if (op.op === 'add') return cur + v;
  if (op.op === 'subtract') return cur - v;
  if (op.op === 'set') return v;
  if (op.op === 'pct') return cur * (1 + v / 100);
  return cur;
}
export function computeNew(p, intent) {
  const salePrice = intent.price ? round2(applyOp(p.salePrice, intent.price)) : p.salePrice;
  const listPrice = intent.price ? round2(applyOp(p.listPrice, intent.price)) : p.listPrice;
  const quantity = intent.stock ? Math.max(0, Math.round(applyOp(p.quantity, intent.stock))) : p.quantity;
  return { salePrice, listPrice, quantity };
}
export function matchProducts(products, filter) {
  if (!filter) return [];
  const f = String(filter).toLocaleLowerCase('tr');
  return products.filter((p) => (p.title || '').toLocaleLowerCase('tr').includes(f) || (p.category || '').toLocaleLowerCase('tr').includes(f));
}

export async function applyPriceInventory(items) {
  const r = await fetch(`https://apigw.trendyol.com/integration/inventory/sellers/${S}/products/price-and-inventory`, {
    method: 'POST', headers: H(), body: JSON.stringify({ items }),
  });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
  if (!r.ok) throw new Error(d.errors ? JSON.stringify(d.errors) : `HTTP ${r.status}`);
  return d.batchRequestId || JSON.stringify(d);
}

export async function fetchProductByBarcode(barcode) {
  const d = await getApproved(`barcode=${encodeURIComponent(barcode)}&page=0&size=1`);
  const c = (d.content || [])[0];
  const v = c?.variants?.find((x) => x.barcode === barcode);
  if (!v) return null;
  return { contentId: c.contentId, title: c.title, locked: !!v.locked, images: (c.images || []).map((i) => i.url) };
}

export async function updateContentImages(contentId, imageUrls) {
  const body = { items: [{ contentId: Number(contentId), images: imageUrls.slice(0, 8).map((url) => ({ url })) }] };
  const r = await fetch(`https://apigw.trendyol.com/integration/product/sellers/${S}/products/content-bulk-update`, {
    method: 'POST', headers: H(), body: JSON.stringify(body),
  });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
  if (!r.ok) throw new Error(d.errors ? JSON.stringify(d.errors) : `HTTP ${r.status}`);
  return d.batchRequestId || JSON.stringify(d);
}

export async function answerQuestion(questionId, text) {
  const r = await fetch(`https://apigw.trendyol.com/integration/qna/sellers/${S}/questions/${questionId}/answers`, {
    method: 'POST', headers: H(), body: JSON.stringify({ text }),
  });
  if (!r.ok) {
    const txt = await r.text();
    let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
    throw new Error(d.errors ? JSON.stringify(d.errors) : `HTTP ${r.status}`);
  }
  return true;
}

export async function updateContentText(contentId, fields) {
  const item = { contentId: Number(contentId) };
  if (fields.title) item.title = fields.title;
  if (fields.description) item.description = fields.description;
  const r = await fetch(`https://apigw.trendyol.com/integration/product/sellers/${S}/products/content-bulk-update`, {
    method: 'POST', headers: H(), body: JSON.stringify({ items: [item] }),
  });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
  if (!r.ok) throw new Error(d.errors ? JSON.stringify(d.errors) : `HTTP ${r.status}`);
  return d.batchRequestId || JSON.stringify(d);
}
