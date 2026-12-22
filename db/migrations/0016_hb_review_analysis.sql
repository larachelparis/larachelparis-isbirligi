-- Hepsiburada yorum AI aksiyon planı (manuel yüklenen HB yorumlarından). reviews source='hepsiburada'.
-- HB yorum API'si/scraping yok → satıcı panelinden Excel export ile yüklenir. MCP migration (2026-07-09).
create table public.hb_review_analysis (
  tenant_id uuid primary key references public.tenants(id),
  body text,
  updated_at timestamptz default now()
);
alter table public.hb_review_analysis enable row level security;
create policy hb_review_analysis_tenant on public.hb_review_analysis for all using (is_tenant_member(tenant_id));
