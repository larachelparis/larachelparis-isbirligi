-- Taslak proje silinirken başvuru eklerinin de silinebilmesi — 2026-11-23.
-- Yalnız mağaza ekibi silebilir (influencer kendi yüklediğini de silemez).
drop policy if exists application_files_delete on storage.objects;
create policy application_files_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'application-files'
    and split_part(name, '/', 1) ~ '^[0-9]{1,18}$'
    and exists(select 1 from public.campaign_applications a
                where a.id = split_part(name, '/', 1)::bigint and public.is_tenant_member(a.tenant_id))
  );
