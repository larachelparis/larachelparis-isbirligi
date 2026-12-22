-- Onaylı fiyat eşitleme denetim kaydı: kanala NE yazıldı, eski/yeni fiyat, sonuç.
-- written_price: Trendyol'da kanala yazılan LİSTE fiyatı (görünen fiyattan farklıdır — kampanya oranı).
-- MCP migration (2026-07-09).
create table public.price_sync_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  product_key text,
  title text,
  channel text not null,          -- trendyol | hepsiburada
  old_price numeric,              -- eski görünen fiyat
  new_price numeric,              -- hedeflenen görünen fiyat
  written_price numeric,          -- kanala fiilen yazılan fiyat
  note text,
  status text,                    -- ok | error
  applied_by text,
  applied_at timestamptz default now()
);
alter table public.price_sync_log enable row level security;
create policy price_sync_log_tenant on public.price_sync_log for all using (is_tenant_member(tenant_id));
