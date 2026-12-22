-- Influencer manuel giris isareti + elle duzenleme zaman damgasi (/influencer duzenleme).
-- manual=true: web formundan (Primy) gelmeyen, elle eklenen kayit (Excel ice aktarim dahil).
-- edited_at: kart elle duzenlendiginde damgalanir. (2026-07-22)
alter table public.influencers add column if not exists manual boolean default false;
alter table public.influencers add column if not exists edited_at timestamptz;

-- Form disi (submission_id olmayan) tum kayitlari manuel isaretle.
update public.influencers set manual = true where submission_id is null;
