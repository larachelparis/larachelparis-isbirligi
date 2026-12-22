-- SEO Checklist modulu (GoldenWeb 136 madde). Canli DB'ye MCP migration olarak uygulandi (2026-07-07).
create table public.seo_checklist (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  category text not null, item text not null,
  impact text, difficulty text,
  status text default 'bilinmiyor',
  note text, rank int,
  updated_at timestamptz default now(),
  unique (tenant_id, category, item)
);
alter table public.seo_checklist enable row level security;
create policy seo_checklist_tenant on public.seo_checklist for all using (is_tenant_member(tenant_id));
