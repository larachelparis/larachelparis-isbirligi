-- 0055: Portal "Seviyem" sayfası için girdi.
-- Seviye/skor tablosu yok; panel gibi portal da başvurular + teslimlerden hesaplar (portal/lib/levels.js).
-- Bu RPC yalnız girişli influencer'ın kendi kayıtlarını döndürür; geri bildirim metni yerine yalnız var/yok bilgisi gider.

create or replace function public.portal_my_level_inputs()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with me as (
    select i.id, coalesce(i.worked, false) as worked
    from public.influencers i where i.auth_user_id = auth.uid() limit 1
  ), apps as (
    select a.id, a.status, a.shipped_at, a.delivered_at, c.delivery_days
    from public.campaign_applications a
    join public.campaigns c on c.id = a.campaign_id
    join me on me.id = a.influencer_id
  )
  select jsonb_build_object(
    'id', (select id from me),
    'worked', coalesce((select worked from me), false),
    'apps', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'status', a.status, 'shipped_at', a.shipped_at, 'delivered_at', a.delivered_at,
        'delivery_days', a.delivery_days)) from apps a), '[]'::jsonb),
    'dels', coalesce((select jsonb_agg(jsonb_build_object(
        'application_id', d.application_id, 'url', d.url, 'status', d.status,
        'feedback', (d.feedback is not null and btrim(d.feedback) <> ''), 'created_at', d.created_at))
      from public.application_deliverables d where d.application_id in (select id from apps)), '[]'::jsonb)
  );
$$;

revoke execute on function public.portal_my_level_inputs() from public, anon;
grant execute on function public.portal_my_level_inputs() to authenticated;
