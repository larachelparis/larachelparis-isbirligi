-- Paket B: proje bazlı AI aday kısa listesi + Hook/Hold/CTA senaryo şablonu.
-- Senaryo alanları campaigns tablosunda; portal açık projeleri tüm kolonlarıyla okuyabildiği için
-- influencer'a da görünür (bilinçli: brief'in parçası). AI kısa listesi yalnız panel sahibine açık.

alter table public.campaigns
  add column if not exists hook_options text,
  add column if not exists hold text,
  add column if not exists cta text,
  add column if not exists cta_goals text[] not null default '{}';

create table if not exists public.campaign_ai_picks (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id bigint not null references public.campaigns(id) on delete cascade,
  picks jsonb not null,
  summary text,
  considered int,
  model text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists campaign_ai_picks_campaign_idx on public.campaign_ai_picks (campaign_id, created_at desc);

alter table public.campaign_ai_picks enable row level security;
drop policy if exists campaign_ai_picks_owner on public.campaign_ai_picks;
create policy campaign_ai_picks_owner on public.campaign_ai_picks for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id))
  with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
