-- Reklam verisine dönem boyutu: '30d' (günlük sync) + '365d' (haftalık sync)
-- Reklamlar sayfası dönem sekmesiyle ikisini de gösterir (2026-07-09)
alter table public.ad_accounts add column period text not null default '30d';
alter table public.ad_campaigns add column period text not null default '30d';

-- (tenant, platform) unique index'i dönemi de kapsamalı, yoksa 365d satırı 30d ile çakışır
drop index public.ad_accounts_tenant_id_platform_idx;
create unique index ad_accounts_tenant_id_platform_period_idx on public.ad_accounts (tenant_id, platform, period);
