-- Hepsiburada listing başlık/görsel önbelleği. Listing endpoint'i başlık vermez;
-- sipariş detayından (sku->name) toplanır ve burada kalıcılaşır ki günlük sync ucuz kalsın.
-- PII saklanmaz — yalnızca ürün adı + görsel. MCP migration olarak uygulandı (2026-07-09).
create table public.hb_title_cache (
  tenant_id uuid not null references public.tenants(id),
  hb_sku text not null,
  title text,
  image text,
  updated_at timestamptz default now(),
  primary key (tenant_id, hb_sku)
);
alter table public.hb_title_cache enable row level security;
create policy hb_title_cache_tenant on public.hb_title_cache for all using (is_tenant_member(tenant_id));
