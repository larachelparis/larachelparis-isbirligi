import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const dynamic = 'force-dynamic';

// "50k"/"118b"/"1,2m"/"11.8"/"4639" -> tam sayi. b/k=bin, m=milyon.
function foll(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Math.round(v);
  let s = String(v).trim().toLowerCase().replace(/\s/g, '');
  if (!s || s === '-') return null;
  let mult = 1, np = s;
  if ('mbk'.includes(s.slice(-1))) { mult = s.endsWith('m') ? 1_000_000 : 1000; np = s.slice(0, -1); }
  np = np.replace(/\./g, 'X').replace(/,/g, '.').replace(/X/g, '.').replace(/[^\d.]/g, '');
  if (!np || np === '.') return null;
  let val = parseFloat(np) * mult;
  if (mult === 1 && np.includes('.') && val < 1000) val *= 1000;
  return Math.round(val);
}
const str = (v, n = 300) => { const s = (v == null ? '' : String(v)).trim(); return s === '' || s === '-' ? null : s.slice(0, n); };
function handle(v) {
  const s = str(v, 200); if (!s) return null;
  const m = s.match(/(?:instagram\.com|tiktok\.com|youtube\.com)\/@?([A-Za-z0-9._\-]+)/i);
  const raw = m ? m[1] : s.replace(/^@/, '');
  const clean = (raw.match(/[A-Za-z0-9._\-]+/) || [''])[0]; // ilk kullanıcı-adı parçası (?igsh=… vb. kırpılır)
  return clean ? clean.slice(0, 80) : null;
}

function normalize(o) {
  return {
    full_name: str(o.full_name || o.name, 160),
    email: str(o.email, 160),
    phone: str(o.phone, 60),
    address: str(o.address, 400),
    ig_handle: handle(o.ig_handle || o.instagram),
    ig_followers: foll(o.ig_followers),
    tt_handle: handle(o.tt_handle || o.tiktok),
    tt_followers: foll(o.tt_followers),
    yt_handle: handle(o.yt_handle || o.youtube),
    yt_followers: foll(o.yt_followers),
    content_types: str(o.content_types, 300),
    skin_types: str(o.skin_types, 200),
    hair_types: str(o.hair_types, 200),
    collab_model: str(o.collab_model, 120),
    prev_brands: str(o.prev_brands, 400),
    wanted_products: str(o.wanted_products, 300),
    work_note: str(o.work_note, 300),
    worked: o.worked === true || o.worked === 'true' ? true : undefined,
  };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const items = Array.isArray(body) ? body : (body.influencers || (body.full_name || body.ig_handle ? [body] : []));
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const TENANT = t?.id;
    if (!items.length) return Response.json({ error: 'Kayıt yok' }, { status: 400 });

    // Mevcut ig_handle -> id (guncelleme icin)
    // 1000 satır sınırı: sayfalayarak hepsini al, yoksa mevcut kayıt bulunamayıp çift eklenir.
    const existing = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from('influencers').select('id, ig_handle').eq('tenant_id', TENANT).order('id').range(from, from + 999);
      existing.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const byHandle = {};
    for (const e of existing || []) if (e.ig_handle) byHandle[e.ig_handle.toLowerCase()] = e.id;

    const now = new Date().toISOString();
    const results = [];
    for (const raw of items.slice(0, 200)) {
      const f = normalize(raw);
      if (!f.full_name && !f.ig_handle) { results.push({ name: '(boş)', action: 'skipped' }); continue; }
      const key = (f.ig_handle || '').toLowerCase();
      const clean = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== null));
      if (key && byHandle[key]) {
        await supabase.from('influencers').update({ ...clean, edited_at: now }).eq('id', byHandle[key]);
        results.push({ name: f.full_name || '@' + f.ig_handle, action: 'updated' });
      } else {
        const { data: ins } = await supabase.from('influencers')
          .insert({ ...clean, tenant_id: TENANT, manual: true, edited_at: now }).select('id').single();
        if (ins?.id && key) byHandle[key] = ins.id; // ayni handle iki kez gelirse ikincisi gunceller
        results.push({ name: f.full_name || '@' + f.ig_handle, action: 'inserted' });
      }
    }
    const inserted = results.filter((r) => r.action === 'inserted').length;
    const updated = results.filter((r) => r.action === 'updated').length;
    return Response.json({ ok: true, inserted, updated, results });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
