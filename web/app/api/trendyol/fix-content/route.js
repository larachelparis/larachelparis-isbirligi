import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';
import { fetchProductByBarcode, updateContentText } from '../../../../lib/trendyol';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { barcode, title, description } = await req.json();
    if (!barcode || (!title && !description)) return Response.json({ error: 'Eksik bilgi' }, { status: 400 });
    const p = await fetchProductByBarcode(barcode);
    if (!p) return Response.json({ error: "Ürün Trendyol'da bulunamadı" }, { status: 404 });
    if (p.locked) return Response.json({ error: 'Ürün kilitli, güncellenemez' }, { status: 400 });
    const batchId = await updateContentText(p.contentId, { title, description });
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    if (t?.id) {
      await supabase.from('ty_write_log').insert({
        tenant_id: t.id, user_email: user.email, op: 'content-fix', barcode: String(barcode), title: p.title,
        before: { title: p.title }, after: { title: title || null, desc: !!description }, batch_id: String(batchId), status: 'submitted',
      });
    }
    // panelde de düzeltildi olarak işaretle
    await supabase.from('products').update({ ty_typo_count: 0, ty_typos: [] }).eq('barcode', barcode);
    return Response.json({ ok: true, batchId: String(batchId) });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
