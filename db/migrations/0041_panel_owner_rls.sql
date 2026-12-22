-- Panel yalnız mağaza sahibine açık (2026-11-20).
-- Sebep: aynı Supabase projesinde influencer portalı hesapları açılacak; "authenticated"
-- olan herkese açık politikalar bu hesaplara da açılırdı.
--   * integration_settings (SIR içerir): authenticated/true  -> yalnız sahip
--   * question_insights:                 authenticated/true  -> is_tenant_member
--   * tenants_insert: oturumu olan herkes kendi adına tenant açıp "sahip" olabiliyordu -> kaldırıldı
--     (yeni tenant yalnız service_role / SQL editörüyle açılır).

create or replace function public.is_panel_owner()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from public.tenants where owner_id = auth.uid());
$$;

drop policy if exists integration_settings_auth on public.integration_settings;
create policy integration_settings_owner on public.integration_settings
  for all to authenticated using (public.is_panel_owner()) with check (public.is_panel_owner());

drop policy if exists "authenticated full access" on public.question_insights;
create policy question_insights_tenant on public.question_insights
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists tenants_insert on public.tenants;
