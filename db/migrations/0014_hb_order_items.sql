-- Hepsiburada sipariş kalemleri (satış + komisyon analizi). Sipariş detayından, artımlı.
-- Her sipariş bir kez çekilir (durum değişebilir diye açık/kargodakiler tazelenir).
-- PII saklanmaz — yalnızca ürün/tutar/komisyon. MCP migration olarak uygulandı (2026-07-09).
create table public.hb_order_items (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  order_number text not null,
  line_id text not null,
  hb_sku text,
  title text,
  quantity integer default 1,
  unit_price numeric,
  total_price numeric,
  commission numeric,
  commission_rate numeric,
  vat_rate numeric,
  cargo text,
  status text,
  order_date timestamptz,
  updated_at timestamptz default now(),
  unique (tenant_id, order_number, line_id)
);
alter table public.hb_order_items enable row level security;
create policy hb_order_items_tenant on public.hb_order_items for all using (is_tenant_member(tenant_id));
create index hb_order_items_date on public.hb_order_items (tenant_id, order_date);
