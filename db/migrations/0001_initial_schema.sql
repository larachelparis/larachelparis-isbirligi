-- 0001 — İlk şema (Faz 0). Çok kiracılı analitik SaaS, RLS ile tenant izolasyonu.
-- Supabase projesi: trendyol-satis-asistani (rtcbzyylrzywpbolbqtg, eu-central-1)

create extension if not exists pgcrypto;

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  trendyol_seller_id text,
  plan text not null default 'free',
  created_at timestamptz not null default now()
);
create index on public.tenants(owner_id);

create or replace function public.is_tenant_member(t uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists(select 1 from public.tenants where id = t and owner_id = auth.uid());
$$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  trendyol_id text, barcode text, content_main_id text,
  title text, description text, category text, brand text,
  list_price numeric, sale_price numeric, stock integer, approved boolean,
  attributes jsonb default '[]', visibility_score integer,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.products(tenant_id);
create unique index on public.products(tenant_id, barcode);

create table public.product_metrics_daily (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  date date not null, price numeric, stock integer,
  sales_qty integer default 0, orders integer default 0, revenue numeric default 0
);
create index on public.product_metrics_daily(tenant_id, date);
create unique index on public.product_metrics_daily(product_id, date);

create table public.keyword_cache (
  id bigint generated always as identity primary key,
  keyword text not null, location_code integer not null default 2792,
  language_code text not null default 'tr',
  search_volume integer, competition text, cpc numeric,
  fetched_at timestamptz not null default now()
);
create unique index on public.keyword_cache(keyword, location_code, language_code);

create table public.keyword_opportunities (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  keyword text not null, search_volume integer, competition text,
  action text, in_title boolean default false, relevant boolean default true,
  reason text, created_at timestamptz not null default now()
);
create index on public.keyword_opportunities(tenant_id, product_id);

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  type text not null, current_value text, suggested_value text,
  status text not null default 'draft',
  created_at timestamptz not null default now(), approved_at timestamptz
);
create index on public.suggestions(tenant_id, product_id, status);

create table public.change_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  suggestion_id uuid references public.suggestions(id) on delete set null,
  user_id uuid references auth.users(id),
  action text, old_value text, new_value text, api_response jsonb,
  created_at timestamptz not null default now()
);
create index on public.change_log(tenant_id);

create table public.competitor_snapshots (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  keyword text, brand text, title text, price numeric, rating numeric,
  review_count integer, badges jsonb default '[]', position integer,
  captured_at timestamptz not null default now()
);
create index on public.competitor_snapshots(tenant_id, keyword);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  start_date date not null, end_date date, type text not null, channel text,
  title text not null, description text, link text, cost numeric,
  source text not null default 'manual', created_at timestamptz not null default now()
);
create index on public.events(tenant_id, start_date);

create table public.channel_spend (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  channel text not null, date date not null, spend numeric default 0,
  impressions bigint, clicks bigint, conversions numeric
);
create index on public.channel_spend(tenant_id, date);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_number text not null, order_date timestamptz, status text,
  gross_amount numeric, discount numeric, created_at timestamptz not null default now()
);
create index on public.orders(tenant_id, order_date);
create unique index on public.orders(tenant_id, order_number);

create table public.order_lines (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  product_name text, barcode text, quantity integer, price numeric,
  commission_expected numeric, commission_actual numeric
);
create index on public.order_lines(tenant_id);

create table public.commission_audit (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  expected_rate numeric, actual_rate numeric, expected_amount numeric,
  actual_amount numeric, discrepancy numeric, status text,
  created_at timestamptz not null default now()
);
create index on public.commission_audit(tenant_id, status);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  trendyol_question_id text, product_id uuid references public.products(id) on delete set null,
  question_text text, status text, answer_text text, asked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.questions(tenant_id, status);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  type text not null, severity text not null default 'info',
  product_id uuid references public.products(id) on delete cascade,
  title text not null, detail text, status text not null default 'open',
  created_at timestamptz not null default now()
);
create index on public.alerts(tenant_id, status, severity);

-- RLS
alter table public.tenants enable row level security;
create policy tenants_select on public.tenants for select using (owner_id = auth.uid());
create policy tenants_insert on public.tenants for insert with check (owner_id = auth.uid());
create policy tenants_update on public.tenants for update using (owner_id = auth.uid());
create policy tenants_delete on public.tenants for delete using (owner_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['products','product_metrics_daily','keyword_opportunities','suggestions','change_log','competitor_snapshots','events','channel_spend','orders','order_lines','commission_audit','questions','alerts']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id))', t || '_tenant', t);
  end loop;
end $$;

alter table public.keyword_cache enable row level security;
create policy keyword_cache_read on public.keyword_cache for select using (auth.role() = 'authenticated');
