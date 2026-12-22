-- Paket A (Kolaj karşılaştırması): başvuru seçimini hızlandıran işaretler.
-- favorite: kişi düzeyinde (Kişiler ve tüm projelerde geçerli), yalnız panel görür.
-- reviewed_at: başvuru düzeyinde "incelendi" işareti; boşsa kart incelenmemiş sayılır.
-- Portal RPC'leri influencer/başvuru satırını açık sütun listesiyle döndürdüğü için
-- bu alanlar portala sızmaz.

alter table public.influencers add column if not exists favorite boolean not null default false;
alter table public.campaign_applications add column if not exists reviewed_at timestamptz;

create index if not exists influencers_favorite_idx on public.influencers (tenant_id) where favorite;
