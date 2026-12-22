-- Trendyol Genel Bakış (HB Genel Bakış paritesi): listing sağlığı + sipariş aksiyon durumu.
-- Trendyol ürün API'si archived/locked/onSale/rejected/blacklisted döndürüyordu ama saklanmıyordu.
-- ty_summary: sipariş durum sayıları (Trendyol sipariş API'si en fazla 14 günlük pencere verir).
-- MCP migration (2026-07-09).
alter table public.products add column if not exists ty_archived boolean;
alter table public.products add column if not exists ty_locked boolean;
alter table public.products add column if not exists ty_rejected boolean;
alter table public.products add column if not exists ty_blacklisted boolean;
alter table public.products add column if not exists ty_has_campaign boolean;

create table public.ty_summary (
  tenant_id uuid primary key references public.tenants(id),
  orders_created integer default 0,        -- PAKETLENECEK (aksiyon gerektirir)
  orders_picking integer default 0,
  orders_invoiced integer default 0,
  orders_shipped integer default 0,
  orders_at_collection integer default 0,
  orders_delivered integer default 0,
  orders_cancelled integer default 0,
  orders_returned integer default 0,
  orders_undelivered integer default 0,
  window_days integer default 14,
  updated_at timestamptz default now()
);
alter table public.ty_summary enable row level security;
create policy ty_summary_tenant on public.ty_summary for all using (is_tenant_member(tenant_id));
