-- Cohort analizi modülü (/cohort). Aylık müşteri cohort'ları — yalnız AGREGAT, PII yok.
-- Kaynak: Trendyol sipariş API (customerId) + Shopify GraphQL (pazaryeri etiketleri hariç).
-- HB dahil değil (hb_order_items müşteri kimliği tutmuyor). MCP migration olarak uygulandı (2026-08-06).
create table public.cohort_monthly (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  channel text not null,              -- 'Trendyol' | 'Web sitesi' | 'Tümü'
  cohort_month date not null,         -- ilk alım ayının 1'i
  month_offset int not null,          -- 0 = ilk alım ayı, 1 = sonraki ay ...
  customers int not null default 0,   -- bu ofset ayında sipariş veren TEKİL müşteri (işlem değil!)
  orders int not null default 0,
  revenue numeric not null default 0,
  cohort_size int not null default 0, -- cohort'un m0 tekil müşteri sayısı (her satırda tekrarlanır)
  updated_at timestamptz default now(),
  unique (tenant_id, channel, cohort_month, month_offset)
);
alter table public.cohort_monthly enable row level security;
create policy cohort_monthly_tenant on public.cohort_monthly for all using (is_tenant_member(tenant_id));
create index cohort_monthly_lookup on public.cohort_monthly (tenant_id, channel, cohort_month);
