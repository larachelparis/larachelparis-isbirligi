-- Ürün görsel sayısı (İçerik Sağlığı panosu — "az görselli ürünler"). sync_products.py doldurur.
-- Trendyol ürün API'si zaten images döndürüyordu, saklanmıyordu. MCP migration (2026-07-09).
alter table public.products add column if not exists ty_image_count integer;
