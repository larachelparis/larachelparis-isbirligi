-- Trendyol buybox: BİZİM görünen fiyatımız (buybox rakipte olsa bile).
-- API ilk 3 fiyatı + bizim sıramızı veriyor:
--   sıra 1 -> bizim fiyat = buyboxPrice · sıra 2 -> secondBuyboxPrice · sıra 3 -> thirdBuyboxPrice
--   sıra 4+ -> API vermiyor, ty_our_price NULL kalır (bilinmiyor).
-- MCP migration (2026-07-09).
alter table public.products add column if not exists ty_our_price numeric;
alter table public.products add column if not exists ty_second_price numeric;
alter table public.products add column if not exists ty_third_price numeric;
