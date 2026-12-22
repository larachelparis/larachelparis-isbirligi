-- Manuel eklenen influencer'larda paylasim/kullanim izni teyidi.
-- Web formundan gelenlerde izin alanlari vardir; elle/Excel ile eklenenlerde YOKTUR,
-- bu yuzden panel "paylasim izinleri teyit edilmelidir" uyarisi gosterir. (2026-07-22)
alter table public.influencers add column if not exists permission_confirmed boolean default false;
alter table public.influencers add column if not exists permission_confirmed_at timestamptz;
