import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';
import { applyPriceInventory } from '../../../../lib/trendyol';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { items } = await req.json();
    if (!Array.isArray(items) || !items.length) return Response.json({ error: 'Uygulanacak ürün yok' }, { status: 400 });
    if (items.length > 200) return Response.json({ error: 'Tek seferde en fazla 200 ürün' }, { status: 400 });

    const locked = items.filter((i) => i.locked);
    const usable = items.filter((i) => !i.locked);
    if (!usable.length) return Response.json({ error: 'Tüm ürünler kilitli, uygulanamadı' }, { status: 400 });

    const payload = usable.map((i) => ({ barcode: i.barcode, quantity: i.next.quantity, salePrice: i.next.salePrice, listPrice: i.next.listPrice }));
    const batchId = await applyPriceInventory(payload);

    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    if (t?.id) {
      await supabase.from('ty_write_log').insert(usable.map((i) => ({
        tenant_id: t.id, user_email: user.email, op: 'price-inventory',
        barcode: i.barcode, title: i.title, before: i.current, after: i.next,
        batch_id: String(batchId), status: 'submitted',
      })));
    }
    return Response.json({ ok: true, batchId: String(batchId), applied: usable.length, skippedLocked: locked.length });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
