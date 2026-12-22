-- Search Console kelime fırsatları (Kelime Fırsatları sayfası).
-- sync_gsc_keywords.py (headless, GSC REST) günlük çeker: eşiğe yakın sorgular (yüksek gösterim,
-- düşük tıklama/sıra) = hızlı SEO kazançları. uber_* alanları Ubersuggest MCP ile AYRI zenginleştirilir
-- (MCP headless cron'da çalışmaz); GSC sync bu alanlara dokunmaz (upsert yalnız GSC kolonlarını yazar).
-- MCP migration (2026-07-19).
create table public.gsc_keyword_opps (
  tenant_id uuid not null references public.tenants(id),
  query text not null,
  clicks integer,
  impressions integer,
  ctr numeric,
  position numeric,
  opp_score numeric,
  uber_volume integer,
  uber_difficulty integer,
  uber_cpc numeric,
  uber_synced_at timestamptz,
  updated_at timestamptz default now(),
  primary key (tenant_id, query)
);
alter table public.gsc_keyword_opps enable row level security;
create policy gsc_keyword_opps_tenant on public.gsc_keyword_opps for all using (is_tenant_member(tenant_id));
