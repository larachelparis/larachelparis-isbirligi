// Panel yalnız mağaza sahibine açık. Aynı Supabase projesinde başka türden hesaplar
// (ör. influencer portalı) açılabileceği için "oturum var" yetmez.
// tenants tablosunun RLS'i yalnız owner_id = auth.uid() satırını döndürür:
// satır görünüyorsa kullanıcı sahiptir. Hata durumunda kapalı kalır (false).
export async function isOwner(supabase) {
  const { data, error } = await supabase.from('tenants').select('id').limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

export const FORBIDDEN = { error: 'Bu hesabın panele erişim yetkisi yok' };
