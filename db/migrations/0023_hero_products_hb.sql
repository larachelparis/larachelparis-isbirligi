-- Hero ürün analizine Hepsiburada kanalı. Trendyol/Web ile aynı model:
--   hero skor = 0.45 × stratejik + 0.55 × HB performansı; kanal başına ilk 3 = hero.
-- HB performansı: satış adedi %40 · ciro %20 · net marj %15 · BUYBOX sahipliği %15 · stok %10
-- (HB'de yorum/puan verisi yok — onun yerine buybox sahipliği: kutu rakipteyse satış rakibe gider,
--  o ürün HB'de hero olamaz.) Eşleştirme: shopify_title -> shopify_catalog.sku -> hb_listings.merchant_sku
-- MCP migration (2026-07-09).
alter table public.hero_products add column if not exists hb_merchant_sku text;
alter table public.hero_products add column if not exists hb_units integer;
alter table public.hero_products add column if not exists hb_revenue numeric;
alter table public.hero_products add column if not exists hb_net numeric;
alter table public.hero_products add column if not exists hb_commission_rate numeric;
alter table public.hero_products add column if not exists hb_buybox_rank integer;
alter table public.hero_products add column if not exists hb_seller_count integer;
alter table public.hero_products add column if not exists hb_stock integer;
alter table public.hero_products add column if not exists hb_perf_score numeric;
alter table public.hero_products add column if not exists hb_hero_score numeric;
alter table public.hero_products add column if not exists hb_verdict text;
