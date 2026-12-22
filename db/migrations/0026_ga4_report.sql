-- Google Analytics (GA4) akademi cercevesi rapor tablolari (/analytics sayfasi).
-- sync_ga4_report.py (servis hesabi, property 458544373) haftalik doldurur (SALT-OKUNUR).
-- Kanal geliri (ga_channels) sync_ga4.py'de ayri kalir. MCP migration (2026-07-21).

create table if not exists public.ga_overview (
  tenant_id uuid not null references public.tenants(id),
  period text not null,               -- '28d' | '90d'
  users bigint, new_users bigint, sessions bigint, engaged_sessions bigint,
  engagement_rate numeric, avg_session_sec numeric, engagement_sec bigint,
  key_events bigint, revenue numeric, transactions bigint, purchases bigint,
  bounce_rate numeric,
  updated_at timestamptz default now(),
  primary key (tenant_id, period)
);
alter table public.ga_overview enable row level security;
create policy ga_overview_tenant on public.ga_overview for all using (is_tenant_member(tenant_id));

create table if not exists public.ga_trend (
  tenant_id uuid not null references public.tenants(id),
  ym text not null,                   -- 'YYYYMM'
  sessions bigint, users bigint, revenue numeric, transactions bigint,
  updated_at timestamptz default now(),
  primary key (tenant_id, ym)
);
alter table public.ga_trend enable row level security;
create policy ga_trend_tenant on public.ga_trend for all using (is_tenant_member(tenant_id));

create table if not exists public.ga_breakdown (
  tenant_id uuid not null references public.tenants(id),
  section text not null,              -- device | city | audience | page | product | funnel
  label text not null,
  rank int,
  sessions bigint, users bigint, revenue numeric, transactions bigint,
  views bigint, engagement_sec bigint, cnt bigint,
  updated_at timestamptz default now(),
  primary key (tenant_id, section, label)
);
alter table public.ga_breakdown enable row level security;
create policy ga_breakdown_tenant on public.ga_breakdown for all using (is_tenant_member(tenant_id));
