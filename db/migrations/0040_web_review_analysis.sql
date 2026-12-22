-- Web (Judge.me) musteri yorumlari AI analizi (/yorumlar sayfasi): ortak temalar,
-- guclu yonler, iyilestirme alanlari. reviews source='web' uzerinden uretilir.
-- Trendyol (review_analysis) ve HB (hb_review_analysis) ile ayni desen. (2026-08-22)
create table if not exists public.web_review_analysis (
  tenant_id uuid primary key references public.tenants(id),
  body text,
  updated_at timestamptz default now()
);
alter table public.web_review_analysis enable row level security;
create policy web_review_analysis_tenant on public.web_review_analysis for all using (is_tenant_member(tenant_id));
