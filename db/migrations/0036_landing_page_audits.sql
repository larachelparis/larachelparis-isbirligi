-- Ürün Sayfaları (landing page CRO denetimi) modülü. Canlı DB'ye MCP migration olarak uygulandı (2026-08-05).
create table public.landing_page_audits (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  handle text not null,
  title text not null,
  url text not null,
  price numeric,
  score int,
  scores jsonb,
  ozet text,
  guclu jsonb,
  sorunlar jsonb,
  hizli_kazanimlar jsonb,
  ab_test jsonb,
  updated_at timestamptz default now(),
  unique (tenant_id, handle)
);
alter table public.landing_page_audits enable row level security;
create policy landing_page_audits_tenant on public.landing_page_audits for all using (is_tenant_member(tenant_id));

-- Tema/şablon düzeyi denetim (tüm ürün sayfaları için ortak bulgular)
create table public.landing_page_template_audit (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  data jsonb not null,
  updated_at timestamptz default now(),
  unique (tenant_id)
);
alter table public.landing_page_template_audit enable row level security;
create policy landing_page_template_audit_tenant on public.landing_page_template_audit for all using (is_tenant_member(tenant_id));
