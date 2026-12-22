-- Uclu (3 urunluk) set destegi + urun gorseli.
-- 3+ farkli urunlu sepet orani yalniz %5.9 oldugu icin DOGRUDAN uclu sayimi tek basina ince kalir;
-- bu yuzden iki kanit turu tutulur:
--   kanit='sepet'  -> uclu gercekten en az 3 sepette birlikte gorulmus
--   kanit='zincir' -> ucunun de ikili baglari guclu (A-B, B-C, A-C lift >= 1.5); dogrudan az
--                     gorulmus olsa bile tutarli bir rutin olusturur. lift = en zayif halka.
-- (2026-08-02)
alter table public.products add column if not exists image text;
alter table public.bundle_affinity add column if not exists senaryo_ad text;
alter table public.bundle_affinity add column if not exists senaryo_aciklama text;
alter table public.bundle_affinity add column if not exists urun_c text not null default '';
alter table public.bundle_affinity add column if not exists boyut smallint default 2;
alter table public.bundle_affinity add column if not exists kanit text;

-- Birincil anahtar uclu urunu de kapsamali (urun_c ikililerde bos string)
alter table public.bundle_affinity drop constraint if exists bundle_affinity_pkey;
alter table public.bundle_affinity add primary key (tenant_id, urun_a, urun_b, urun_c);
