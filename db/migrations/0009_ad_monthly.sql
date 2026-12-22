-- Reklam harcamasinin ay bazli kirilimi (Reklamlar sayfasi yillik gorunum grafigi).
-- sync_ads.py yil zamanserisinden doldurur (upsert). MCP migration olarak uygulandi (2026-07-09).
create table public.ad_monthly (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  platform text not null,
  month date not null, -- ayin ilk gunu
  spend numeric default 0,
  conversions numeric default 0,
  impressions bigint default 0,
  clicks bigint default 0,
  updated_at timestamptz default now(),
  unique (tenant_id, platform, month)
);
alter table public.ad_monthly enable row level security;
create policy ad_monthly_tenant on public.ad_monthly for all using (is_tenant_member(tenant_id));
