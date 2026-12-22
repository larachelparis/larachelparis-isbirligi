import { createClient } from '../../../lib/supabase/server';
import { isOwner } from '../../../lib/supabase/owner';
import { ALL_FIELDS } from '../../../lib/settingsCatalog';

export const dynamic = 'force-dynamic';

const VALID_KEYS = new Set(ALL_FIELDS.map((f) => f.key));

async function requireUser() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // Ayarlar yalnız mağaza sahibine açık; sahibi olmayan oturum "giriş yok" gibi ele alınır.
  return { supabase, user: user && (await isOwner(supabase)) ? user : null };
}

// GET → kayıtlı tüm ayarlar { key: value }
export async function GET() {
  const { supabase, user } = await requireUser();
  if (!user) return Response.json({ error: 'Giriş gerekli' }, { status: 401 });
  const { data, error } = await supabase.from('integration_settings').select('key,value');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const values = {};
  for (const r of data || []) values[r.key] = r.value;
  return Response.json({ values });
}

// POST { values: { KEY: 'değer', ... } } → upsert. Boş değer = kaydı sil.
export async function POST(req) {
  const { supabase, user } = await requireUser();
  if (!user) return Response.json({ error: 'Giriş gerekli' }, { status: 401 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'Geçersiz istek' }, { status: 400 }); }
  const entries = Object.entries(body?.values || {}).filter(([k]) => VALID_KEYS.has(k));
  if (!entries.length) return Response.json({ error: 'Kaydedilecek alan yok' }, { status: 400 });

  const now = new Date().toISOString();
  const toUpsert = entries
    .filter(([, v]) => String(v ?? '').trim() !== '')
    .map(([key, value]) => ({ key, value: String(value).trim(), updated_at: now }));
  const toDelete = entries.filter(([, v]) => String(v ?? '').trim() === '').map(([k]) => k);

  if (toUpsert.length) {
    const { error } = await supabase.from('integration_settings').upsert(toUpsert);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }
  if (toDelete.length) {
    const { error } = await supabase.from('integration_settings').delete().in('key', toDelete);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true, saved: toUpsert.length, cleared: toDelete.length });
}
