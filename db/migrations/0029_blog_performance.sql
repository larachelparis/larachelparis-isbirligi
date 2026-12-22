-- Blog yazi performansi (/blog sayfasindaki "Yayinlanan yazilarin performansi" bolumu).
-- sync_blog_performance.py: GA4 (goruntulenme/kullanici/sure) + Search Console (tik/gosterim/sira),
-- URL yoluna gore eslesir. SALT-OKUNUR, haftalik tazelenir. (2026-08-01)
create table if not exists public.blog_performance (
  tenant_id uuid not null references public.tenants(id),
  path text not null,                 -- /blogs/blog/yazi-slug
  title text,                         -- slug'dan turetilir
  is_article boolean default true,    -- false = liste/indeks sayfasi
  lang text,                          -- tr | en
  views bigint, users bigint, sessions bigint, engagement_sec bigint,
  views_28d bigint,
  clicks bigint, impressions bigint, ctr numeric, position numeric,
  updated_at timestamptz default now(),
  primary key (tenant_id, path)
);
alter table public.blog_performance enable row level security;
create policy blog_performance_tenant on public.blog_performance for all using (is_tenant_member(tenant_id));
