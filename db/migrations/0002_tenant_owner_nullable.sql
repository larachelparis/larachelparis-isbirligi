-- 0002 — Dogfood/seed için: tenant, owner (auth user) bağlanmadan oluşturulabilsin.
-- Kullanıcı kayıt olunca owner_id set edilir (admin-oluşturulan tenant deseni).
alter table public.tenants alter column owner_id drop not null;
