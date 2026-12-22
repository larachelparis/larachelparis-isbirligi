import { createClient } from './server';
import { isOwner, FORBIDDEN } from './owner';

// API uçları için: oturum + mağaza sahipliği. Yetki yoksa döndürülecek Response'u verir,
// yetki varsa null. Kullanım: const deny = await denyUnlessOwner(); if (deny) return deny;
export async function denyUnlessOwner() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
  if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
  return null;
}
