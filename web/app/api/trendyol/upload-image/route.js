import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') return Response.json({ error: 'Dosya yok' }, { status: 400 });
    if (file.size > 8 * 1024 * 1024) return Response.json({ error: 'Dosya 8MB üstü' }, { status: 400 });
    const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${user.id}/${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const { error } = await supabase.storage.from('product-images').upload(path, buf, { contentType: file.type || 'image/jpeg', upsert: false });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return Response.json({ url: data.publicUrl });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
