-- Saatlik satis haritasi (/saatlik sayfasi): kanal x hafta gunu x saat kirilimi.
-- sync_hourly_sales.py: Trendyol siparis API + hb_order_items + Shopify siparisleri (TR saati).
-- SALT-OKUNUR; iptal/iade siparisler haric. Gunluk tazelenir. (2026-08-02)
--
-- TUZAK: Trendyol orderDate epoch'u TR YEREL saati UTC gibi tasir; +3 cevirisi YAPILMAZ
-- (dogrulandi: taze siparislerde lastModifiedDate - orderDate medyani -3sa, yeni "Created"
-- siparisler UTC'ye gore gelecekte cikiyor). Yanlis cevrilirse tum harita 3 saat kayar.
create table if not exists public.hourly_sales (
  tenant_id uuid not null references public.tenants(id),
  channel text not null,          -- Trendyol | Hepsiburada | Web sitesi
  weekday smallint not null,      -- 0=Pazartesi .. 6=Pazar
  hour smallint not null,         -- 0..23 (Turkiye saati)
  orders integer default 0,
  units integer default 0,
  revenue numeric default 0,
  updated_at timestamptz default now(),
  primary key (tenant_id, channel, weekday, hour)
);
alter table public.hourly_sales enable row level security;
create policy hourly_sales_tenant on public.hourly_sales for all using (is_tenant_member(tenant_id));

create table if not exists public.hourly_sales_meta (
  tenant_id uuid not null references public.tenants(id),
  channel text not null,
  days integer,
  first_order timestamptz,
  last_order timestamptz,
  updated_at timestamptz default now(),
  primary key (tenant_id, channel)
);
alter table public.hourly_sales_meta enable row level security;
create policy hourly_sales_meta_tenant on public.hourly_sales_meta for all using (is_tenant_member(tenant_id));
