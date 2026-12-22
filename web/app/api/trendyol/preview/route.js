import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';
import { fetchAllProducts, matchProducts, computeNew } from '../../../../lib/trendyol';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { filter, price, stock } = await req.json();
    if (!filter) return Response.json({ error: 'Filtre (örn. ürün/kategori adı) gerekli' }, { status: 400 });
    if (!price && !stock) return Response.json({ error: 'Fiyat veya stok işlemi belirt' }, { status: 400 });

    const products = await fetchAllProducts();
    const matched = matchProducts(products, filter);
    const items = matched.map((p) => ({
      barcode: p.barcode, title: p.title,
      current: { salePrice: p.salePrice, listPrice: p.listPrice, quantity: p.quantity },
      next: computeNew(p, { price, stock }),
      locked: p.locked, hasActiveCampaign: p.hasActiveCampaign,
    })).filter((i) => i.current.salePrice !== i.next.salePrice || i.current.listPrice !== i.next.listPrice || i.current.quantity !== i.next.quantity);
    return Response.json({ count: items.length, filter, items });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
