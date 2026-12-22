-- Müşteri yaşam döngüsü otomasyonu — Faz 0 (2026-11-23).
-- Web (Shopify) müşterileri + sipariş satırları -> ürün bazlı tekrar alım döngüsü -> otomatik hatırlatma kuyruğu.
-- Trendyol müşterilerine mesaj atılamaz; Trendyol verisi yalnız döngü hesabına katkı verir (müşteri tutulmaz).
-- Strateji: 04-Projects/mineaderm/strategy/2026-11-23-musteri-yasam-dongusu-otomasyon-arastirmasi.md
-- PII içerir (ad, e-posta, telefon) -> RLS yalnız panel sahibi (is_panel_owner), influencer hesapları göremez.

-- 1) Web müşterileri (son durum, her sync'te upsert)
create table if not exists public.lc_customers (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id text not null,                 -- Shopify gid://shopify/Customer/..
  name text, email text, phone text,
  email_consent text,                        -- SUBSCRIBED | NOT_SUBSCRIBED | UNSUBSCRIBED | PENDING ...
  sms_consent text,
  orders_count int not null default 0,
  total_spent numeric not null default 0,
  first_order_at timestamptz, last_order_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, customer_id)
);

-- 2) Sipariş satırları (iptal/pazaryeri hariç; her satır bir kez)
create table if not exists public.lc_order_lines (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  line_id text not null,                     -- Shopify LineItem gid
  customer_id text not null,
  order_name text not null,
  order_at timestamptz not null,
  product_id text,                           -- Shopify Product gid (set ürünleri dahil)
  product_title text,
  sku text, barcode text,
  quantity int not null default 1,
  unit_price numeric,
  primary key (tenant_id, line_id)
);
create index if not exists lc_order_lines_cust on public.lc_order_lines (tenant_id, customer_id, order_at);
create index if not exists lc_order_lines_prod on public.lc_order_lines (tenant_id, product_id);

-- 3) Ürün döngüleri + ürün bazlı otomasyon ayarı
create table if not exists public.lc_product_cycles (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id text not null,
  product_title text,
  barcode text,
  -- gözlenen (sync hesaplar)
  web_pairs int not null default 0,  web_median_days int,
  ty_pairs int not null default 0,   ty_median_days int,
  p25_days int, p75_days int,
  buyers int not null default 0,             -- son 24 ayda bu ürünü alan web müşterisi
  repeat_buyers int not null default 0,
  -- kullanılan (öncelik: manual > web(>=5 çift) > trendyol(>=5) > birleşik > varsayılan 40)
  cycle_days int not null default 40,
  cycle_source text not null default 'varsayilan',
  -- ayarlar (panelden)
  manual_days int check (manual_days is null or manual_days between 5 and 365),
  enabled boolean not null default false,    -- bu ürün için hatırlatma açık mı
  discount_pct numeric not null default 0 check (discount_pct between 0 and 40),  -- %40 tavan kuralı
  discount_step int not null default 2 check (discount_step in (1, 2)),           -- indirim hangi hatırlatmada
  lead_days int not null default 7 check (lead_days between 0 and 30),            -- döngüden kaç gün önce (kargo+tampon)
  step2_after_days int not null default 7 check (step2_after_days between 2 and 30),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, product_id)
);

-- 4) Kuyruk: motorun ürettiği aksiyonlar (gönderim Faz 2'de)
create table if not exists public.lc_queue (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id text not null,
  product_id text not null,
  flow text not null check (flow in ('replenish_1', 'replenish_2', 'winback')),
  source_order_name text not null,           -- hangi siparişe göre hesaplandı
  due_date date not null,
  discount_pct numeric not null default 0,
  status text not null default 'planned'
    check (status in ('planned', 'no_consent', 'suppressed', 'sent', 'converted', 'expired', 'cancelled')),
  reason text,
  sent_at timestamptz, converted_order text, converted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, customer_id, product_id, flow, source_order_name)
);
create index if not exists lc_queue_due on public.lc_queue (tenant_id, status, due_date);

-- 5) Genel ayar (tenant başına tek satır)
create table if not exists public.lc_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  auto_send boolean not null default false,  -- GENEL ANAHTAR: kapalıyken hiçbir şey gönderilmez
  daily_cap int not null default 150 check (daily_cap between 0 and 5000),
  min_gap_days int not null default 7 check (min_gap_days between 1 and 60),  -- kişi başı pazarlama mesajı aralığı
  holdout_pct int not null default 10 check (holdout_pct between 0 and 50),   -- kontrol grubu
  winback_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.lc_customers enable row level security;
alter table public.lc_order_lines enable row level security;
alter table public.lc_product_cycles enable row level security;
alter table public.lc_queue enable row level security;
alter table public.lc_settings enable row level security;

drop policy if exists lc_customers_owner on public.lc_customers;
create policy lc_customers_owner on public.lc_customers for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id)) with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
drop policy if exists lc_order_lines_owner on public.lc_order_lines;
create policy lc_order_lines_owner on public.lc_order_lines for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id)) with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
drop policy if exists lc_product_cycles_owner on public.lc_product_cycles;
create policy lc_product_cycles_owner on public.lc_product_cycles for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id)) with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
drop policy if exists lc_queue_owner on public.lc_queue;
create policy lc_queue_owner on public.lc_queue for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id)) with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
drop policy if exists lc_settings_owner on public.lc_settings;
create policy lc_settings_owner on public.lc_settings for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id)) with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
