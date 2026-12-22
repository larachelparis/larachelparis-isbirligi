-- Cohort ham sipariş olayları — Trendyol API yalnız son ~4 ayı verdiği için geçmiş burada BİRİKİR.
-- PII yok: customer_key = sha256 hash (kanal önekli). Haftalık sync upsert eder, cohort_monthly buradan hesaplanır.
-- MCP migration olarak uygulandı (2026-08-06).
create table public.cohort_orders (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  channel text not null,               -- 'Trendyol' | 'Web sitesi'
  customer_key text not null,          -- 'ty:<hash>' | 'sh:<hash>' — kimliksiz, geri çözülemez
  order_number text not null,
  order_month date not null,           -- sipariş ayının 1'i (gün/saat tutulmaz)
  revenue numeric not null default 0,
  created_at timestamptz default now(),
  unique (tenant_id, channel, order_number)
);
alter table public.cohort_orders enable row level security;
create policy cohort_orders_tenant on public.cohort_orders for all using (is_tenant_member(tenant_id));
create index cohort_orders_lookup on public.cohort_orders (tenant_id, channel, customer_key);
