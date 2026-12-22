-- Hepsiburada reklam (HepsiAd) tavsiyeleri — AI'ın HB satış/marj/stok verisinden ürettiği strateji.
-- HB reklam API'si yok; uygulama satıcı panelinden manuel. MCP migration olarak uygulandı (2026-07-09).
create table public.hb_ad_advice (
  tenant_id uuid primary key references public.tenants(id),
  body text,
  updated_at timestamptz default now()
);
alter table public.hb_ad_advice enable row level security;
create policy hb_ad_advice_tenant on public.hb_ad_advice for all using (is_tenant_member(tenant_id));
