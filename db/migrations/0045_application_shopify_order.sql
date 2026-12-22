-- Influencer başvurusu → Shopify siparişi (2026-11-21). Yalnız ekleme; mevcut veriye dokunmaz.
--
-- Panelde onaylı bir başvuru için "Shopify siparişi oluştur" adımı bu sütunları doldurur.
-- Aynı başvuruya ikinci sipariş açılmasın diye oluşturma öncesi satır 'creating' olarak
-- ayrılır (koşullu UPDATE; yalnız shopify_order_status boş ya da 'failed' ise).
--
-- Portal tarafı: portal_* fonksiyonları sütunları tek tek seçtiği için bu alanlar
-- influencer'a dönmez. RLS: mevcut campaign_applications_tenant politikası geçerli.
--
-- Not: 0044 (influencer grupları + duyuru) ayrı bir işe ait; bu dosya ondan bağımsızdır.

alter table public.campaign_applications
  add column if not exists shopify_order_status text
    check (shopify_order_status in ('creating','draft','order','failed')),
  add column if not exists shopify_draft_order_id text,     -- gid://shopify/DraftOrder/…
  add column if not exists shopify_order_id text,           -- gid://shopify/Order/…
  add column if not exists shopify_order_name text,         -- #1234 ya da #D12
  add column if not exists shopify_order_created_at timestamptz,
  add column if not exists shopify_order_error text,
  add column if not exists shopify_order_by uuid;           -- oluşturan panel kullanıcısı

create unique index if not exists campaign_applications_shopify_order
  on public.campaign_applications (shopify_order_id) where shopify_order_id is not null;
create unique index if not exists campaign_applications_shopify_draft
  on public.campaign_applications (shopify_draft_order_id) where shopify_draft_order_id is not null;
