import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';
import { updateContentImages } from '../../../../lib/trendyol';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { contentId, images, barcode, title, before } = await req.json();
    if (!contentId || !Array.isArray(images) || !images.length) return Response.json({ error: 'En az 1 görsel + ürün gerekli' }, { status: 400 });
    if (images.length > 8) return Response.json({ error: 'Trendyol en fazla 8 görsel kabul eder' }, { status: 400 });
    const batchId = await updateContentImages(contentId, images);
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    if (t?.id) {
      await supabase.from('ty_write_log').insert({
        tenant_id: t.id, user_email: user.email, op: 'images', barcode: String(barcode || ''), title: title || '',
        before: { images: before || [] }, after: { images }, batch_id: String(batchId), status: 'submitted',
      });
    }
    return Response.json({ ok: true, batchId: String(batchId), count: images.length });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
