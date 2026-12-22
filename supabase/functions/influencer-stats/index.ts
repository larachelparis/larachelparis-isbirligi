// Influencerların Instagram istatistiklerini (takipçi, ort. beğeni/izlenme, etkileşim oranı) La Rachel'in
// kendi Apify hesabıyla çeker. pg_cron her gün çağırır: ?mode=missing yalnız hiç çekilmemişleri,
// ?mode=full herkesi günceller (full en çok 6 günde bir çalışır, Apify kredisi boşa gitmesin).
// Gerekli secret: APIFY_TOKEN (Supabase > Edge Functions > Secrets). SUPABASE_URL ve
// SUPABASE_SERVICE_ROLE_KEY Supabase tarafından otomatik verilir.
// Yayında olan sürüm Supabase'e MCP ile yüklendi (proje afeomzcbkvvfgziutpsw, fonksiyon influencer-stats).
// Zamanlama: pg_cron işleri influencer-stats-missing (her gün 04:30 UTC) ve influencer-stats-full (Pazartesi 05:00 UTC).
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APIFY = Deno.env.get('APIFY_TOKEN');
const FULL_MIN_DAYS = 6;

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const avg = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number'); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };

Deno.serve(async (req) => {
  if (!APIFY) return json({ error: 'APIFY_TOKEN tanımlı değil (Edge Functions > Secrets)' }, 500);
  const mode = new URL(req.url).searchParams.get('mode') === 'full' ? 'full' : 'missing';
  const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
  const { data: tenant } = await sb.from('tenants').select('id').limit(1).single();
  if (!tenant) return json({ error: 'tenant yok' }, 500);

  if (mode === 'full') {
    const { data: last } = await sb.from('app_meta').select('value').eq('tenant_id', tenant.id).eq('key', 'ig_stats_full_run').maybeSingle();
    if (last?.value && Date.now() - new Date(last.value).getTime() < FULL_MIN_DAYS * 86400e3) return json({ ok: true, skipped: 'full run too recent' });
  }

  let q = sb.from('influencers').select('id,ig_handle').eq('tenant_id', tenant.id).not('ig_handle', 'is', null);
  if (mode === 'missing') q = q.is('stats_updated_at', null);
  const { data: infs, error } = await q.limit(5000);
  if (error) return json({ error: error.message }, 500);
  const valid = (infs || []).filter((x) => /^[A-Za-z0-9._]+$/.test(x.ig_handle || ''));
  const byHandle = new Map(valid.map((x) => [x.ig_handle.toLowerCase(), x.id]));
  const handles = [...new Set(valid.map((x) => x.ig_handle))];
  const now = new Date().toISOString();
  let done = 0; let apifyError: string | null = null;

  for (let i = 0; i < handles.length; i += 20) {
    const batch = handles.slice(i, i + 20);
    const r = await fetch(`https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?token=${APIFY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usernames: batch }),
    });
    if (!r.ok) { apifyError = `Apify ${r.status}: ${(await r.text()).slice(0, 160)}`; break; }
    const items = await r.json();
    for (const u of items || []) {
      const un = String(u.username || '').toLowerCase(); const id = byHandle.get(un);
      if (!id) continue;
      const posts = u.latestPosts || u.posts || [];
      const likes = avg(posts.map((p: any) => p.likesCount));
      const views = avg(posts.map((p: any) => p.videoViewCount ?? p.videoPlayCount));
      const foll = typeof u.followersCount === 'number' ? u.followersCount : null;
      // Apify bir alanı döndürmezse mevcut (elle girilmiş) değerin üzerine NULL yazma.
      const body: Record<string, unknown> = { stats_updated_at: now };
      if (foll !== null) body.ig_followers = foll;
      if (likes !== null) body.ig_avg_likes = likes;
      if (views !== null) body.ig_avg_views = views;
      if (likes && foll) body.engagement_rate = Math.round((likes / foll) * 10000) / 100;
      if (u.fullName) body.ig_name = u.fullName;
      const src = u.profilePicUrlHD || u.profilePicUrl;
      if (src) {
        try {
          const pic = await fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0' } });
          if (pic.ok) {
            const path = `${un.replace(/[^a-z0-9._-]/g, '')}.jpg`;
            const up = await sb.storage.from('influencer-pics').upload(path, await pic.arrayBuffer(), { contentType: pic.headers.get('content-type') || 'image/jpeg', upsert: true });
            if (!up.error) body.ig_profile_pic = sb.storage.from('influencer-pics').getPublicUrl(path).data.publicUrl;
          }
        } catch (_) { /* fotoğraf alınamazsa istatistik yine yazılır */ }
      }
      await sb.from('influencers').update(body).eq('id', id);
      done++;
    }
  }
  if (mode === 'full' && !apifyError) await sb.from('app_meta').upsert({ tenant_id: tenant.id, key: 'ig_stats_full_run', value: now }, { onConflict: 'tenant_id,key' });
  return json({ ok: !apifyError, mode, handles: handles.length, updated: done, error: apifyError });
});
