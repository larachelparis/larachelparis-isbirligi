-- Hero ürün tespiti modülü.
-- Stratejik puanlama (Google Sheet "hero ürün" çalışmasından) + canlı performans metrikleri
-- birleşip Trendyol ve web sitesi için hero ürün adaylarını çıkarır.
-- Canlı DB'ye MCP migration'ları olarak uygulandı: hero_products_table + hero_products_ty_match (2026-07-05).

create table public.hero_products (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  name text not null,                    -- kanonik ürün adı (İngilizce, stratejik listeden)
  ty_product_id uuid references public.products(id),
  ty_match text,                         -- products.title ILIKE deseni (senkron her koşuda çözer)
  shopify_title text,                    -- shopify_products.title eşleşmesi (web satışı için)
  strategic jsonb,                       -- 14 stratejik kriter puanı (1-10)
  strategic_score int,                   -- kriter toplamı (PUAN, max 140)
  keyword text,                          -- ana arama kelimesi
  keyword_volume int,                    -- aylık arama hacmi
  market_growth text,                    -- pazar büyüme hızı (son 5 yıl, serbest metin)
  -- senkronla güncellenen canlı metrik anlık görüntüsü:
  ty_units_30d int,
  ty_rating numeric,
  ty_reviews int,
  ty_conversion numeric,
  ty_favorites int,
  ty_return_rate numeric,
  web_orders_365d int,
  web_revenue_365d numeric,
  -- hesaplanan skorlar (0-100):
  ty_perf_score numeric,
  web_perf_score numeric,
  ty_hero_score numeric,
  web_hero_score numeric,
  ty_verdict text,                       -- hero | aday | izle
  web_verdict text,
  updated_at timestamptz default now(),
  unique (tenant_id, name)
);
alter table public.hero_products enable row level security;
create policy hero_products_tenant on public.hero_products for all using (is_tenant_member(tenant_id));
