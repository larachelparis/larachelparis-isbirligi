-- Başvuru mesajlarına dosya eki (resim, video, belge) — 2026-11-23.
--
-- Dosyalar özel (public olmayan) 'application-files' bucket'ında: <başvuru id>/<rastgele>-<ad>.
-- Okuma: başvurunun sahibi influencer ya da mağaza ekibi; imzalı (süreli) bağlantıyla açılır.
-- Yazma: mağaza ekibi ya da başvurusu geri çekilmemiş, aktif portal üyesi influencer.
-- Sınırlar: video 50 MB, resim 10 MB, diğer 20 MB (bucket üst sınırı 50 MB = projenin genel yükleme sınırı).
-- Video süresi (3 dk) tarayıcıda denetlenir; boyut sınırı burada (bucket + portal_send_message) kesindir.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-files', 'application-files', false, 52428800, array[
  'image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif',
  'video/mp4','video/quicktime','video/webm','video/x-m4v',
  'application/pdf','text/plain',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip','application/x-zip-compressed'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Dosya yolunun ilk klasörü başvuru id'si; erişim o başvuruya göre.
create or replace function public.application_file_access(p_name text, p_write boolean default false)
returns boolean language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_folder text := split_part(p_name, '/', 1);
  v_app public.campaign_applications%rowtype;
begin
  if v_folder !~ '^[0-9]{1,18}$' then return false; end if;
  select * into v_app from public.campaign_applications where id = v_folder::bigint;
  if not found then return false; end if;
  if public.is_tenant_member(v_app.tenant_id) then return true; end if;
  return exists(
    select 1 from public.influencers i
     where i.id = v_app.influencer_id and i.auth_user_id = auth.uid()
       and (not p_write or (i.portal_status = 'active' and v_app.status <> 'cancelled')));
end $$;
revoke execute on function public.application_file_access(text, boolean) from public, anon;
grant execute on function public.application_file_access(text, boolean) to authenticated;

drop policy if exists application_files_read on storage.objects;
create policy application_files_read on storage.objects for select to authenticated
  using (bucket_id = 'application-files' and public.application_file_access(name, false));
drop policy if exists application_files_insert on storage.objects;
create policy application_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'application-files' and public.application_file_access(name, true));

-- Mesajda ek: [{path, name, type, size}]. Eki olan mesajın metni boş olabilir.
alter table public.application_messages add column if not exists attachments jsonb not null default '[]';
alter table public.application_messages drop constraint if exists application_messages_body_check;
alter table public.application_messages add constraint application_messages_body_check
  check (length(body) <= 4000 and (length(btrim(body)) > 0 or jsonb_array_length(attachments) > 0));

-- Ek listesini doğrular: en çok 5 dosya, yolu bu başvurunun klasöründe, depoda gerçekten var,
-- boyutu türünün sınırında. Döner: depodaki gerçek boyut/tür ile temizlenmiş liste.
create or replace function public.application_clean_attachments(p_application bigint, p jsonb)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_out jsonb := '[]'::jsonb;
  e jsonb;
  v_obj record;
  v_size bigint;
  v_type text;
  v_limit bigint;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return '[]'::jsonb; end if;
  if jsonb_array_length(p) > 5 then raise exception 'Bir mesaja en fazla 5 dosya eklenebilir'; end if;
  for e in select * from jsonb_array_elements(p) loop
    if split_part(e->>'path', '/', 1) <> p_application::text then raise exception 'Geçersiz dosya'; end if;
    select o.name, o.metadata into v_obj from storage.objects o
     where o.bucket_id = 'application-files' and o.name = e->>'path';
    if not found then raise exception 'Dosya yüklenmemiş: %', coalesce(e->>'name', e->>'path'); end if;
    v_size := coalesce((v_obj.metadata->>'size')::bigint, 0);
    v_type := coalesce(v_obj.metadata->>'mimetype', e->>'type', '');
    v_limit := case when v_type like 'video/%' then 52428800
                    when v_type like 'image/%' then 10485760
                    else 20971520 end;
    if v_size > v_limit then
      raise exception '% çok büyük (en çok % MB)', coalesce(e->>'name', 'Dosya'), v_limit / 1048576;
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'path', e->>'path', 'name', left(coalesce(nullif(btrim(e->>'name'), ''), 'dosya'), 200),
      'type', v_type, 'size', v_size));
  end loop;
  return v_out;
end $$;
revoke execute on function public.application_clean_attachments(bigint, jsonb) from public, anon;
grant execute on function public.application_clean_attachments(bigint, jsonb) to authenticated;

create or replace function public.portal_messages(p_application bigint)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_app bigint;
begin
  select a.id into v_app
    from public.campaign_applications a
    join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid();
  if v_app is null then raise exception 'Başvuru bulunamadı'; end if;

  update public.application_messages set read_at = now()
   where application_id = v_app and sender = 'admin' and read_at is null;

  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body,
                                        'attachments', m.attachments, 'created_at', m.created_at,
                                        'read_at', m.read_at)
                     order by m.id)
      from public.application_messages m where m.application_id = v_app), '[]'::jsonb);
end $$;

-- Eski (iki parametreli) imza kaldırılır; yeni imza eki de alır.
drop function if exists public.portal_send_message(bigint, text);
create or replace function public.portal_send_message(p_application bigint, p_body text, p_attachments jsonb default '[]')
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare
  v_app public.campaign_applications%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_att jsonb;
  v_id bigint;
begin
  select a.* into v_app
    from public.campaign_applications a
    join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid() and i.portal_status = 'active';
  if not found then raise exception 'Başvuru bulunamadı'; end if;
  if v_app.status = 'cancelled' then raise exception 'Geri çekilmiş başvuruya mesaj yazılamaz'; end if;
  v_att := public.application_clean_attachments(v_app.id, p_attachments);
  if length(v_body) = 0 and jsonb_array_length(v_att) = 0 then raise exception 'Mesaj boş olamaz'; end if;
  if length(v_body) > 2000 then raise exception 'Mesaj en fazla 2000 karakter olabilir'; end if;
  if (select count(*) from public.application_messages
       where application_id = v_app.id and sender = 'influencer' and created_at > now() - interval '10 minutes') >= 15 then
    raise exception 'Çok sık mesaj gönderildi, biraz sonra tekrar dene';
  end if;

  insert into public.application_messages (tenant_id, application_id, sender, body, attachments, sent_by)
  values (v_app.tenant_id, v_app.id, 'influencer', v_body, v_att, auth.uid())
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.portal_send_message(bigint, text, jsonb) from public, anon;
grant execute on function public.portal_send_message(bigint, text, jsonb) to authenticated;
