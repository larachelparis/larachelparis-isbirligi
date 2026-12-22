-- Influencer geçmiş içerik arşivi: video/görsel/klasör linkleri profil kartından tek ekranda.
-- Talep: Kübra (Telegram, 2026-07-09). MCP migration olarak uygulandı.
create table public.influencer_contents (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  influencer_id bigint not null references public.influencers(id) on delete cascade,
  content_type text default 'video', -- video | gorsel | klasor
  url text not null,
  title text,
  content_date date,
  created_at timestamptz default now()
);
alter table public.influencer_contents enable row level security;
create policy influencer_contents_tenant on public.influencer_contents for all using (is_tenant_member(tenant_id));

-- Kalıcı Google Drive (veya benzeri) klasör linki
alter table public.influencers add column drive_folder_url text;
