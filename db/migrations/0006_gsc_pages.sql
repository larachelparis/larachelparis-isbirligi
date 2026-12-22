-- Search Console sayfa bazli performans (ucretsiz GSC API — BigQuery gerektirmez).
-- MCP migration olarak uygulandi (2026-07-07).
create table public.gsc_pages (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  page text not null,
  clicks int, impressions int, ctr numeric, position numeric,
  top_query text, rank int,
  updated_at timestamptz default now()
);
alter table public.gsc_pages enable row level security;
create policy gsc_pages_tenant on public.gsc_pages for all using (is_tenant_member(tenant_id));
