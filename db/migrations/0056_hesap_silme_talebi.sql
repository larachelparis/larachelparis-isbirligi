-- 0056: Portal hesap silme talebi → panelde onay.
-- Influencer portalda talep açar (portal_request_deletion), ekip panelde onaylar ya da reddeder.
-- Onay = anonimleştirme: kişisel veriler silinir, giriş hesabı (auth.users) kaldırılır.
-- İş birliği geçmişi (başvuru durumu, ödeme, fatura, teslim edilen içerik) yasal saklama için kişisiz kalır.

alter table public.influencers drop constraint if exists influencers_portal_status_check;
alter table public.influencers add constraint influencers_portal_status_check
  check (portal_status = any (array['none', 'pending', 'active', 'blocked', 'deleted']));

create table if not exists public.influencer_deletion_requests (
  id bigserial primary key,
  tenant_id uuid not null,
  influencer_id bigint references public.influencers(id) on delete set null,
  display_name text,
  email text,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  admin_note text
);
create unique index if not exists influencer_deletion_requests_one_pending
  on public.influencer_deletion_requests (influencer_id) where status = 'pending';
create index if not exists influencer_deletion_requests_tenant on public.influencer_deletion_requests (tenant_id, status);

alter table public.influencer_deletion_requests enable row level security;
drop policy if exists deletion_requests_panel_read on public.influencer_deletion_requests;
create policy deletion_requests_panel_read on public.influencer_deletion_requests
  for select to authenticated using (public.is_tenant_member(tenant_id));
-- Yazma yalnız aşağıdaki fonksiyonlarla.

-- Portal: talep aç
create or replace function public.portal_request_deletion(p_reason text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare i public.influencers;
begin
  select * into i from public.influencers where auth_user_id = auth.uid() limit 1;
  if i.id is null then raise exception 'Profil bulunamadı'; end if;
  if exists (select 1 from public.influencer_deletion_requests where influencer_id = i.id and status = 'pending') then
    raise exception 'Zaten bekleyen bir silme talebin var';
  end if;
  insert into public.influencer_deletion_requests (tenant_id, influencer_id, display_name, email, reason)
  values (i.tenant_id, i.id, i.full_name, i.email, nullif(left(btrim(coalesce(p_reason, '')), 1000), ''));
  return public.portal_my_deletion();
end $$;

-- Portal: bekleyen talebi geri çek
create or replace function public.portal_cancel_deletion()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  update public.influencer_deletion_requests r set status = 'cancelled', decided_at = now()
  from public.influencers i
  where i.id = r.influencer_id and i.auth_user_id = auth.uid() and r.status = 'pending';
  return public.portal_my_deletion();
end $$;

-- Portal: son talebin durumu (yoksa null)
create or replace function public.portal_my_deletion()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', r.id, 'status', r.status, 'reason', r.reason, 'requested_at', r.requested_at,
                            'decided_at', r.decided_at, 'admin_note', r.admin_note)
  from public.influencer_deletion_requests r
  join public.influencers i on i.id = r.influencer_id
  where i.auth_user_id = auth.uid()
  order by r.requested_at desc limit 1;
$$;

-- Panel: onayla → anonimleştir + giriş hesabını sil
create or replace function public.panel_approve_deletion(p_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare r public.influencer_deletion_requests; uid uuid;
begin
  select * into r from public.influencer_deletion_requests where id = p_id for update;
  if r.id is null or not public.is_tenant_member(r.tenant_id) then raise exception 'Talep bulunamadı'; end if;
  if r.status <> 'pending' then raise exception 'Talep artık beklemede değil'; end if;

  select auth_user_id into uid from public.influencers where id = r.influencer_id;

  update public.campaign_applications set address_snapshot = null, phone_snapshot = null where influencer_id = r.influencer_id;
  delete from public.influencer_notes where influencer_id = r.influencer_id;
  delete from public.influencer_contents where influencer_id = r.influencer_id;
  delete from public.influencer_group_members where influencer_id = r.influencer_id;
  delete from public.influencer_notifications where influencer_id = r.influencer_id;

  update public.influencers set
    full_name = 'Silinmiş hesap', email = null, phone = null, address = null, city = null, district = null,
    birthday = null, ig_handle = null, tt_handle = null, yt_handle = null, ig_name = null, ig_profile_pic = null,
    message = null, prev_brands = null, wanted_products = null, work_note = null, sent_products = null,
    drive_folder_url = null, submission_id = null, ig_followers = null, tt_followers = null, yt_followers = null,
    ig_avg_likes = null, ig_avg_views = null, tt_avg_likes = null, tt_avg_views = null, engagement_rate = null,
    content_types = null, skin_types = null, hair_types = null, collab_model = null,
    favorite = false, email_opt_out = true, email_opt_out_at = coalesce(email_opt_out_at, now()),
    unsubscribe_token = gen_random_uuid(), auth_user_id = null, portal_status = 'deleted', edited_at = now()
  where id = r.influencer_id;

  update public.influencer_deletion_requests set
    status = 'approved', decided_at = now(), decided_by = auth.uid(),
    admin_note = nullif(left(btrim(coalesce(p_note, '')), 1000), ''),
    email = null, display_name = left(coalesce(display_name, ''), 1) || '***'
  where id = p_id;

  if uid is not null then delete from auth.users where id = uid; end if;
end $$;

-- Panel: reddet (not influencer'a portalda görünür)
create or replace function public.panel_reject_deletion(p_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare r public.influencer_deletion_requests;
begin
  select * into r from public.influencer_deletion_requests where id = p_id for update;
  if r.id is null or not public.is_tenant_member(r.tenant_id) then raise exception 'Talep bulunamadı'; end if;
  if r.status <> 'pending' then raise exception 'Talep artık beklemede değil'; end if;
  update public.influencer_deletion_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid(),
    admin_note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
  where id = p_id;
end $$;

revoke execute on function public.portal_request_deletion(text), public.portal_cancel_deletion(), public.portal_my_deletion(),
  public.panel_approve_deletion(bigint, text), public.panel_reject_deletion(bigint, text) from public, anon;
grant execute on function public.portal_request_deletion(text), public.portal_cancel_deletion(), public.portal_my_deletion(),
  public.panel_approve_deletion(bigint, text), public.panel_reject_deletion(bigint, text) to authenticated;
