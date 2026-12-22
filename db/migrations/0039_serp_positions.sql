-- Pozisyon takibi (/pozisyon sayfasi): takip edilen kelimelerde mineaderm.com'un
-- Google TR organik sirasi, haftalik anlik goruntu. sync_serp.py yazar (DataForSEO
-- SERP verisi zaten cekiliyor — ek API maliyeti YOK, sadece kendi siramiz kaydedilir).
create table if not exists public.serp_positions (
  tenant_id uuid not null references public.tenants(id),
  keyword text not null,
  date date not null,
  position integer,                -- null = ilk 100 organik sonucta yok
  url text,                        -- siralanan sayfamiz
  top jsonb,                       -- ilk 10: [{"d": domain, "p": rank}]
  created_at timestamptz default now(),
  primary key (tenant_id, keyword, date)
);
alter table public.serp_positions enable row level security;
create policy serp_positions_tenant on public.serp_positions for all using (is_tenant_member(tenant_id));
