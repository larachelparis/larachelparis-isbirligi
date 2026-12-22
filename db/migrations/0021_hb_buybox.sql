-- Hepsiburada buybox: listinglerimizdeki tüm satıcılar, sıramız, kazananın fiyatı/puanı.
-- HB buybox API'si (GET /buybox-orders/merchantid/{mid}?skuList=...) Trendyol'dan zengin:
-- rakibin ADINI ve PUANINI da veriyor. sync_hb_buybox.py doldurur. MCP migration (2026-07-09).
create table public.hb_buybox (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  hb_sku text not null,
  merchant_sku text,
  title text,
  our_rank integer,        -- 1 = buybox bizde
  our_price numeric,
  our_rating numeric,      -- satıcı puanımız (buybox sırasını fiyat kadar etkiler)
  winner_name text,
  winner_price numeric,
  winner_rating numeric,
  seller_count integer default 1,
  competitors jsonb,       -- [{rank,name,price,rating}]
  updated_at timestamptz default now(),
  unique (tenant_id, hb_sku)
);
alter table public.hb_buybox enable row level security;
create policy hb_buybox_tenant on public.hb_buybox for all using (is_tenant_member(tenant_id));
