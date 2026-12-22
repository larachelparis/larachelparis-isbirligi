-- Shopify ürün kataloğu: fiyat (indirimli görünen) + stok. Fiyatlandırma sayfasının web sütunu.
-- Köprü tablo: sku -> Hepsiburada merchantSku, barcode -> Trendyol barcode.
-- sync_shopify_catalog.py doldurur. MCP migration (2026-07-09).
create table public.shopify_catalog (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  variant_id text not null,
  product_id text,
  sku text,
  barcode text,
  title text,
  price numeric,             -- görünen (indirimli) satış fiyatı
  compare_at_price numeric,  -- üstü çizili liste fiyatı (indirim varsa)
  inventory integer,
  status text,               -- ACTIVE / DRAFT / ARCHIVED
  updated_at timestamptz default now(),
  unique (tenant_id, variant_id)
);
alter table public.shopify_catalog enable row level security;
create policy shopify_catalog_tenant on public.shopify_catalog for all using (is_tenant_member(tenant_id));
create index shopify_catalog_keys on public.shopify_catalog (tenant_id, sku, barcode);
