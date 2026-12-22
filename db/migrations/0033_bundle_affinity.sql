-- Sepet birliktelik analizi (/setler sayfasi): hangi urunler GERCEKTE birlikte aliniyor.
-- sync_bundle_affinity.py: Trendyol siparis satirlari + hb_order_items sepetlerinden. (2026-08-02)
--
-- LIFT NEDEN SART: En cok birlikte gorulen cift, en guclu bag DEMEK DEGILDIR. Iki urun de cok
-- satiyorsa ayni sepete tesadufen duser. Ornek (gercek veri): "Kepek Sampuani + Nemlendirici Krem"
-- 71 kez birlikte ama lift 0.3 (tesaduf); "Sac Dokulme Serumu + Sac Dokulme Sampuani" 25 kez
-- ama lift 10.6 (gercek rutin). Bundle karari lift ile verilmeli.
create table if not exists public.bundle_affinity (
  tenant_id uuid not null references public.tenants(id),
  urun_a text not null,
  urun_b text not null,
  birlikte integer default 0,
  a_sepet integer default 0,
  b_sepet integer default 0,
  lift numeric,
  guven numeric,                   -- P(B|A) yuzde
  ort_tutar numeric,
  kanal text,
  updated_at timestamptz default now(),
  primary key (tenant_id, urun_a, urun_b)
);
alter table public.bundle_affinity enable row level security;
create policy bundle_affinity_tenant on public.bundle_affinity for all using (is_tenant_member(tenant_id));

create table if not exists public.basket_summary (
  tenant_id uuid not null references public.tenants(id),
  kanal text not null,
  siparis integer, aov numeric,
  tek_urun_aov numeric, coklu_urun_aov numeric,
  coklu_oran numeric,
  gun integer,
  updated_at timestamptz default now(),
  primary key (tenant_id, kanal)
);
alter table public.basket_summary enable row level security;
create policy basket_summary_tenant on public.basket_summary for all using (is_tenant_member(tenant_id));
