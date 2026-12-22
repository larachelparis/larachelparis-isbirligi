-- Hepsiburada CANLI salt-okunur analiz (Trendyol paritesi). sync_hepsiburada.py doldurur.
-- MCP migration olarak uygulandı (2026-07-09).
create table public.hb_listings (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  hb_sku text,
  merchant_sku text,
  title text,
  image text,
  price numeric,
  stock integer,
  dispatch_time integer,
  cargo text,
  is_salable boolean,
  is_locked boolean,
  is_suspended boolean,
  is_frozen boolean,
  deactivation_reasons text,
  updated_at timestamptz default now(),
  unique (tenant_id, merchant_sku, hb_sku)
);
alter table public.hb_listings enable row level security;
create policy hb_listings_tenant on public.hb_listings for all using (is_tenant_member(tenant_id));

create table public.hb_summary (
  tenant_id uuid primary key references public.tenants(id),
  listings_total integer default 0,
  listings_salable integer default 0,
  listings_out_of_stock integer default 0,
  listings_passive integer default 0,
  listings_locked integer default 0,
  stock_units bigint default 0,
  orders_open integer default 0,        -- paketlenecek (aksiyon gerektirir)
  orders_shipped integer default 0,
  orders_delivered integer default 0,
  orders_cancelled integer default 0,
  updated_at timestamptz default now()
);
alter table public.hb_summary enable row level security;
create policy hb_summary_tenant on public.hb_summary for all using (is_tenant_member(tenant_id));
