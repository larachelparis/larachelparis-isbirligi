-- Web sitesi (GA4) urun x gun satis + olaya bagli kampanya urunleri.
-- Pazarlama Etkisi'nde "kampanya baslangicindan itibaren bu urunlerden kac tane satildi"
-- sorusunu yanitlar. product_metrics_daily YALNIZ Trendyol oldugu icin web kampanyalarinin
-- etkisi oradan olculemiyordu. sync_product_daily_web.py doldurur (gunluk). (2026-08-02)
create table if not exists public.product_daily_web (
  tenant_id uuid not null references public.tenants(id),
  item_name text not null,
  date date not null,
  qty integer default 0,
  revenue numeric default 0,
  updated_at timestamptz default now(),
  primary key (tenant_id, item_name, date)
);
alter table public.product_daily_web enable row level security;
create policy product_daily_web_tenant on public.product_daily_web for all using (is_tenant_member(tenant_id));

-- Olaya bagli kampanya urunleri. AYRAC "|" — urun adlarinin ICINDE virgul olabiliyor
-- (or. "Normal, Kuru ve Hassas Ciltler Icin Temizleme Tonigi"), virgul adi bolerdi.
alter table public.events add column if not exists products text;
