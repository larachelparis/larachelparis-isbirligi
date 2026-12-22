import { createClient } from '../../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../../lib/supabase/owner';
import { fetchProductByBarcode } from '../../../../lib/trendyol';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

export async function GET(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const barcode = new URL(req.url).searchParams.get('barcode');
    if (!barcode) return Response.json({ error: 'Barkod gerekli' }, { status: 400 });
    const p = await fetchProductByBarcode(barcode);
    if (!p) return Response.json({ error: "Ürün Trendyol'da bulunamadı" }, { status: 404 });
    return Response.json(p);
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
